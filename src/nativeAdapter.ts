import {NativeModules} from 'react-native';
export type Scalar = string | number | boolean;
export type Sample = Record<string, Scalar>;
type Field = {source:string; key:string; label:string; kind:'number'|'string'|'boolean'};


const MODULE = "MotionModule";           
const START = 'startTracking';           
const STOP = 'stopTracking';             
export const EVENT = 'MotionChanged';     
export const TITLE = 'Motion Sensor Tracker';
export const FIELDS: Field[] = [
  {source:'x',key:'x',label:'X (m/s²)',kind:'number'},
  {source:'y',key:'y',label:'Y (m/s²)',kind:'number'},
  {source:'z',key:'z',label:'Z (m/s²)',kind:'number'},
];
const WITH_MAGNITUDE = true; 
export const COMPASS_KEY: string | null = null; 
const PRIMITIVE_EVENT = false; 


function callNative(method:string){
  const native = NativeModules[MODULE];
  if(!native || typeof native[method] !== 'function'){
    throw new Error(`Missing ${MODULE}.${method}`);
  }
  native[method](); 
}
export function startNative(){callNative(START);}
export function stopNative(){callNative(STOP);}
export function normalize(event:unknown):Sample|null{
  if(PRIMITIVE_EVENT && FIELDS.length!==1)return null;
  if(!PRIMITIVE_EVENT && (!event || typeof event!=='object' || Array.isArray(event)))return null;
  const raw = PRIMITIVE_EVENT ? {[FIELDS[0].source]:event} : event as Record<string,unknown>;
  const result:Sample = {};
  for(const f of FIELDS){
    const v=raw[f.source];
    if(f.kind==='number' && typeof v==='number' && Number.isFinite(v))result[f.key]=v;
    else if(f.kind==='string' && typeof v==='string')result[f.key]=v;
    else if(f.kind==='boolean' && typeof v==='boolean')result[f.key]=v;
    else return null;
  }
  if(COMPASS_KEY!==null){
    const a=result[COMPASS_KEY];
    if(typeof a!=='number')return null;
    result[COMPASS_KEY]=(a%360+360)%360; 
  }
  if(WITH_MAGNITUDE){
    const {x,y,z}=result;
    if(typeof x!=='number'||typeof y!=='number'||typeof z!=='number')return null;
    result.magnitude=Math.hypot(x,y,z);
  }
  return result;
}
export function format(v:Scalar|undefined){
  if(v===undefined)return '--';
  if(typeof v==='number')return v.toFixed(2);
  if(typeof v==='boolean')return v?'Yes':'No';
  return v;
}