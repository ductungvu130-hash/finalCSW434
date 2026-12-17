import React,{useState} from 'react';
import {ActivityIndicator,Button,Text,View} from 'react-native';
import SensorScreen from './src/screen/SensorScreen';
import RecordsScreen from './src/screen/ListScreen';
import useAnonymousAuth from './src/hooks/useAnonymousAuth';
import {createRecord,UI} from './src/records';
import type {Sample} from './src/nativeAdapter';
const LINK_SENSOR=false; 
export default function App(){
  const {uid,loading,error}=useAnonymousAuth();
  const [screen,setScreen]=useState<'sensor'|'history'>('sensor');
  async function saveSensor(name:string,sample:Sample){
    if(!uid)throw new Error('Authentication not ready');
    await createRecord(uid,{...sample,[UI.sensorNameKey]:name});
  }
  return <View style={{flex:1}}>
    <View style={{flex:1}}>
      {screen==='sensor'?<SensorScreen onSave={LINK_SENSOR?saveSensor:undefined}/>:
       loading?<ActivityIndicator/>:uid?<RecordsScreen/>:<Text>{error||'No UID'}</Text>}
    </View>
    <View style={{flexDirection:'row',justifyContent:'space-around',padding:16,paddingBottom:28}}>
      <Button title="Sensor" onPress={()=>setScreen('sensor')} disabled={screen==='sensor'}/>
      <Button title="History" onPress={()=>setScreen('history')} disabled={screen==='history'}/>
    </View>
  </View>;
}
