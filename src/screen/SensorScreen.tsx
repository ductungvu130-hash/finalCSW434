import React,{useEffect,useRef,useState} from 'react';
import {Alert,Button,DeviceEventEmitter,ScrollView,Text,TextInput,View} from 'react-native';
import {EVENT,normalize,startNative,stopNative,Sample} from '../nativeAdapter';
type Vector={x:number;y:number;z:number};
type Props={onSave?:(name:string,sample:Sample)=>Promise<void>};
const REMOVE_GRAVITY=true;
const ALPHA=.8;
const COOLDOWN=750;
export default function SensorScreen({onSave}:Props){
 const [sample,setSample]=useState<Vector|null>(null);
 const [intensity,setIntensity]=useState(0),[count,setCount]=useState(0);
 const [running,setRunning]=useState(false),[threshold,setThreshold]=useState('3.0');
 const [name,setName]=useState(''),[saving,setSaving]=useState(false);
 const active=useRef(false),saveLock=useRef(false),lastShake=useRef(0),limit=useRef(3);
 const gravity=useRef<Vector|null>(null);
 useEffect(()=>{
  const sub=DeviceEventEmitter.addListener(EVENT,(event:unknown)=>{
   if(!active.current)return;
   const v=normalize(event);if(!v)return;
   const {x,y,z}=v;if(typeof x!=='number'||typeof y!=='number'||typeof z!=='number')return;
   setSample({x,y,z});let movement=Math.hypot(x,y,z);
   if(REMOVE_GRAVITY){const g=gravity.current;if(!g){gravity.current={x,y,z};setIntensity(0);return;}
    const next={x:ALPHA*g.x+(1-ALPHA)*x,y:ALPHA*g.y+(1-ALPHA)*y,z:ALPHA*g.z+(1-ALPHA)*z};
    gravity.current=next;movement=Math.hypot(x-next.x,y-next.y,z-next.z);}
   setIntensity(movement);const now=Date.now();
   if(movement>=limit.current&&now-lastShake.current>=COOLDOWN){lastShake.current=now;setCount(c=>c+1);}
  });
  return()=>{sub.remove();const was=active.current;active.current=false;if(was){try{stopNative();}catch(e){console.warn(e);}}};
 },[]);
 function changeThreshold(text:string){setThreshold(text);const n=Number(text.trim());if(text.trim()&&Number.isFinite(n)&&n>0)limit.current=n;}
 function start(){if(active.current)return;const n=Number(threshold.trim());if(!threshold.trim()||!Number.isFinite(n)||n<=0){Alert.alert('Invalid threshold');return;}
  limit.current=n;gravity.current=null;lastShake.current=Date.now();setSample(null);setIntensity(0);
  try{active.current=true;startNative();setRunning(true);}catch(e){active.current=false;setRunning(false);Alert.alert('Start error',String(e));}}
 function stop(){try{stopNative();active.current=false;setRunning(false);}catch(e){Alert.alert('Stop error',String(e));}}
 function reset(){setCount(0);setIntensity(0);lastShake.current=Date.now();}
 async function save(){if(!onSave||saveLock.current)return;if(!sample||!name.trim()){Alert.alert('Enter name and receive data');return;}
  const n=Number(threshold.trim());if(!threshold.trim()||!Number.isFinite(n)||n<=0){Alert.alert('Invalid threshold');return;}
  saveLock.current=true;setSaving(true);try{await onSave(name.trim(),{...sample,magnitude:Math.hypot(sample.x,sample.y,sample.z),intensity,count,threshold:n});setName('');Alert.alert('Saved');}
  catch(e){Alert.alert('Save error',String(e));}finally{saveLock.current=false;setSaving(false);}}
 return <ScrollView contentContainerStyle={{padding:24,paddingTop:40,gap:10}}>
  <Text style={{fontSize:26,fontWeight:'bold'}}>Shake Detector</Text><Text>Status: {running?(sample?'Reading':'Waiting'):'Stopped'}</Text>
  <Text>X: {sample?.x.toFixed(2)??'--'} m/s²</Text><Text>Y: {sample?.y.toFixed(2)??'--'} m/s²</Text><Text>Z: {sample?.z.toFixed(2)??'--'} m/s²</Text>
  <Text>Motion: {intensity.toFixed(2)} m/s²</Text><Text style={{fontSize:24}}>Shakes: {count}</Text>
  <Text>Threshold (m/s²)</Text><TextInput value={threshold} onChangeText={changeThreshold} keyboardType="decimal-pad" style={{borderWidth:1,padding:8}}/>
  <Button title="Start" onPress={start} disabled={running}/><Button title="Stop" onPress={stop} disabled={!running}/><Button title="Reset" onPress={reset}/>
  {onSave&&<View><TextInput value={name} onChangeText={setName} placeholder="Record name"/><Button title="Save record" onPress={save} disabled={saving}/></View>}
 </ScrollView>;
}