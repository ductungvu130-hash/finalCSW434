import {getFirestore,collection,doc,query,where,onSnapshot,addDoc,updateDoc,deleteDoc,serverTimestamp,orderBy} from '@react-native-firebase/firestore';
export type Value=string|number|boolean|null;
export type Field={key:string;label:string;kind:'string'|'number'|'boolean';edit:boolean;search:boolean;
  options?:string[];required?:boolean;min?:number;max?:number;integer?:boolean;
  format?:'date';multiline?:boolean;maxLength?:number};
export type Row={id:string;data:Record<string,unknown>};

export const COLLECTION='Products';
const ROOT=false;
const TIMESTAMP=false; 
export const ALLOW_CREATE=true; 
export const TOGGLE_KEY: string | null = null;
export const FIELDS:Field[]=[
  {key:'name',label:'Session name',kind:'string',edit:true,search:true},
  {key:'x',label:'X',kind:'number',edit:false,search:false},
  {key:'y',label:'Y',kind:'number',edit:false,search:false},
  {key:'z',label:'Z',kind:'number',edit:false,search:false},
  {key:'magnitude',label:'Magnitude',kind:'number',edit:false,search:false},
];

export type UIConfig={
  title:string;editTitle:string;layout:'inline'|'modal'|'screen';
  rowStyle:'card'|'row';fab:boolean;detail:boolean;edit:boolean;remove:boolean;search:boolean;
  cardKeys:string[];filterKey:string|null;sortKey:string|null;defaultSort:'none'|'asc'|'desc';
  showCount:boolean;statsKey:string|null;multiplyKey:string|null;statsScope:'all'|'filtered';
  sensorNameKey:string;accent:string;background:string;
};

export const UI:UIConfig={
  title:'Product manager',editTitle:'Edit',
  layout:'inline',rowStyle:'card',fab:false,detail:false,
  edit:true,remove:true,search:true,cardKeys:[],
  filterKey:'category',sortKey:null,defaultSort:'none',
  showCount:false,statsKey:'price',multiplyKey:null,statsScope:'filtered',
  sensorNameKey:'name',accent:'#2563eb',background:'#f1f5f9',
};

export function fieldText(value:unknown){
  if(value===null||value===undefined)return '--';
  if(typeof value==='boolean')return value?'Yes':'No';
  return String(value);
}
export function validDate(v:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const d=new Date(v+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;
}
export function selectRows(rows:Row[],search:string,filterKey:string|null,filter:string|null,sortKey:string|null,sort:'none'|'asc'|'desc'){
  const term=search.trim().toLowerCase();
  const result=rows.filter(row=>(!term||FIELDS.some(f=>f.search&&String(row.data[f.key]??'').toLowerCase().includes(term)))&&
    (filterKey===null||filter===null||String(row.data[filterKey]??'')===filter));
  if(sortKey!==null&&sort!=='none'){
    result.sort((a,b)=>{
      const x=a.data[sortKey],y=b.data[sortKey];
      if(x==null)return y==null?0:1;if(y==null)return -1;
      const cmp=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y));
      return sort==='asc'?cmp:-cmp;
    });
  }
  return result;
}
export function statistics(rows:Row[],key:string|null,multiplyKey:string|null){
  const nums=key===null?[]:rows.map(r=>r.data[key]).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v));
  const sum=nums.reduce((a,b)=>a+b,0);
  const total=key===null||multiplyKey===null?0:rows.reduce((a,r)=>{
    const x=r.data[key],y=r.data[multiplyKey];
    return typeof x==='number'&&typeof y==='number'&&Number.isFinite(x)&&Number.isFinite(y)?a+x*y:a;
  },0);
  return {count:nums.length,sum,average:nums.length?sum/nums.length:null,min:nums.length?nums.reduce((a,b)=>Math.min(a,b)):null,max:nums.length?nums.reduce((a,b)=>Math.max(a,b)):null,total};
}
const db=getFirestore();
function ref(uid:string){
  if(!uid)throw new Error('No UID');
  return ROOT?collection(db,COLLECTION):collection(db,'users',uid,COLLECTION);
}
function recordDoc(uid:string,id:string){
  if(!uid||!id)throw new Error('Missing UID or document ID');
  return ROOT?doc(db,COLLECTION,id):doc(db,'users',uid,COLLECTION,id);
}
function payload(input:Record<string,unknown>,editOnly=false){
  const result:Record<string,Value>={};
  for(const f of FIELDS){
    if(editOnly&&!f.edit)continue;
    const v=input[f.key];
    if(f.required===false&&f.kind!=='boolean'&&(v==null||(typeof v==='string'&&!v.trim()))){result[f.key]=null;continue;}
    if(f.kind==='string'){
      if(typeof v!=='string'||!v.trim())throw new Error(f.label+' is required');
      if(f.options&&!f.options.includes(v.trim()))throw new Error(f.label+': '+f.options.join(', '));
      if(f.format==='date'&&!validDate(v.trim()))throw new Error(f.label+' must be YYYY-MM-DD');
      if(f.maxLength!==undefined&&v.trim().length>f.maxLength)throw new Error(f.label+' max length '+f.maxLength);
      result[f.key]=v.trim();
    }else if(f.kind==='number'){
      const n=typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v):NaN;
      if(!Number.isFinite(n))throw new Error(f.label+' must be a valid number');
      if(f.min!==undefined&&n<f.min)throw new Error(f.label+' must be >= '+f.min);
      if(f.max!==undefined&&n>f.max)throw new Error(f.label+' must be <= '+f.max);
      if(f.integer&&!Number.isInteger(n))throw new Error(f.label+' must be an integer');
      result[f.key]=n;
    }else{
      if(typeof v!=='boolean')throw new Error(f.label+' must be true or false');
      result[f.key]=v;
    }
  }
  return result;
}
export async function createRecord(uid:string,input:Record<string,unknown>){
  await addDoc(ref(uid),{...payload(input),...(ROOT?{userId:uid}:{}),...(TIMESTAMP?{createdAt:serverTimestamp()}:{})});
}
export async function changeRecord(uid:string,id:string,input:Record<string,unknown>){
  const changes=payload(input,true);
  if(!Object.keys(changes).length)throw new Error('No editable fields');
  await updateDoc(recordDoc(uid,id),changes);
}
export async function toggleRecord(uid:string,id:string,key:string,current:unknown){
  if(key!==TOGGLE_KEY||!FIELDS.some(f=>f.key===key&&f.kind==='boolean'&&f.edit))throw new Error('Invalid toggle field');
  await updateDoc(recordDoc(uid,id),{[key]:current!==true});
}
export async function removeRecord(uid:string,id:string){await deleteDoc(recordDoc(uid,id));}
export function listenRecords(uid:string,onRows:(rows:Row[])=>void,onError:(message:string)=>void){
  const base=ref(uid);
  const q=ROOT?query(base,where('userId','==',uid)):TIMESTAMP?query(base,orderBy('createdAt','desc')):query(base);
  return onSnapshot(q,snapshot=>{
    const rows=snapshot.docs.map(d=>({id:d.id,data:d.data()}));
    onRows(rows);
  },e=>onError(e.message));
}