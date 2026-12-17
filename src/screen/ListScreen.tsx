import React,{memo,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Button,FlatList,Image,ScrollView,StyleSheet,Text,View,VirtualizedList} from 'react-native';
import type {ListRenderItemInfo} from 'react-native';
const DATA_URL='https://files.eiu.io.vn/products_exam_1000.json';
const MODE_START:'FlatList'|'ScrollView'|'BASIC'|'OPTIMIZED'='FlatList';
const ROW_HEIGHT=100;
type Product={id:string;name:string;category:string;price:number;stock:number;image:string};
type Mode='FlatList'|'ScrollView'|'BASIC'|'OPTIMIZED';
type Stats={mounts:number;active:number;images:number;renders:number};
type StatsRef={current:Stats};
const emptyStats=():Stats=>({mounts:0,active:0,images:0,renders:0});
const keyOf=(p:Product)=>p.id;
const getItem=(data:Product[],i:number)=>data[i];
const getItemCount=(data:Product[])=>data.length;
const getLayout=(_:ArrayLike<Product>|null|undefined,index:number)=>({length:ROW_HEIGHT,offset:ROW_HEIGHT*index,index});
function isProduct(v:unknown):v is Product{
 if(!v||typeof v!=='object')return false;
 const p=v as Partial<Product>;
 return ['id','name','category','brand','image','description'].every(k=>typeof p[k as keyof Product]==='string')&&
  [p.price,p.stock].every(n=>typeof n==='number'&&Number.isFinite(n));
}
function ProductRow({item,stats}:{item:Product;stats:StatsRef}){
 stats.current.renders+=1;
 
 useEffect(()=>{stats.current.mounts++;stats.current.active++;return()=>{1};},[stats]);
 return <View style={s.row}>
  <Image source={{uri:item.image}} style={s.image} onLoad={()=>{stats.current.images++;}}/>
  <View style={{flex:1}}><Text numberOfLines={1} style={{fontWeight:'bold'}}>{item.name}</Text>
   <Text>{item.category}</Text><Text>${item.price.toFixed(2)}</Text></View>
 </View>;
}
const MemoRow=memo(ProductRow);
function StatsPanel({stats}:{stats:StatsRef}){
 const [shown,setShown]=useState<Stats>(emptyStats);
 return <View style={s.panel}>
  <Text>Mounts: {shown.mounts} | Active: {shown.active} | Images: {shown.images}</Text>
  <Text>Row render calls: {shown.renders}</Text>
  <View style={s.buttons}><Button title="Snapshot" onPress={()=>setShown({...stats.current})}/>
   <Button title="Reset renders" onPress={()=>{stats.current.renders=0;setShown({...stats.current});}}/></View>
 </View>;
}
function Experiment({items,mode}:{items:Product[];mode:Mode}){
 const stats=useRef<Stats>(emptyStats());
 const stableRender=useCallback(({item}:ListRenderItemInfo<Product>)=><MemoRow item={item} stats={stats}/>,[]);
 return <View style={{flex:1}}><StatsPanel stats={stats}/>
  {mode==='ScrollView'?<ScrollView style={{flex:1}}>{items.map(item=><MemoRow key={item.id} item={item} stats={stats}/>)}</ScrollView>:
   mode==='FlatList'?<FlatList data={items} keyExtractor={keyOf} renderItem={stableRender} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={5}/>:
   mode==='BASIC'?<VirtualizedList data={items} getItem={getItem} getItemCount={getItemCount} keyExtractor={keyOf}
     renderItem={({item})=><ProductRow item={item} stats={stats}/>} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={5}/>:
   <VirtualizedList data={items} getItem={getItem} getItemCount={getItemCount} keyExtractor={keyOf} renderItem={stableRender}
     getItemLayout={getLayout} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={5}/>}
 </View>;
}
export default function App(){
 const [products,setProducts]=useState<Product[]>([]);
 const [mode,setMode]=useState<Mode>(MODE_START);
 const [limit,setLimit]=useState(1000);
 const [header,setHeader]=useState(0);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{const r=await fetch(DATA_URL);if(!r.ok)throw new Error('HTTP '+r.status);
   const data:unknown=await r.json();if(!Array.isArray(data)||!data.every(isProduct))throw new Error('Invalid product JSON');
   setProducts(data);
  }catch(e){setError(String(e));}finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 const items=useMemo(()=>products.slice(0,limit),[products,limit]);
 return <View style={s.page}>
  <Text style={s.title}>Product List Performance</Text><Text>Received: {products.length} | Header changes: {header}</Text>
  <View style={s.buttons}>{(['ScrollView','FlatList','BASIC','OPTIMIZED'] as Mode[]).map(m=><Button key={m} title={m} disabled={mode===m} onPress={()=>setMode(m)}/>)}</View>
  <View style={s.buttons}>{[100,500,1000].map(n=><Button key={n} title={String(n)} disabled={limit===n} onPress={()=>setLimit(n)}/>)}</View>
  <View style={s.buttons}><Button title="Update header" onPress={()=>setHeader(n=>n+1)}/>
   <Button title="Change first price" onPress={()=>setProducts(old=>old.map((p,i)=>i===0?{...p,price:p.price+1}:p))}/></View>
  {loading?<ActivityIndicator/>:error?<View><Text style={{color:'red'}}>{error}</Text><Button title="Retry" onPress={()=>void load()}/></View>:
   <Experiment key={mode+'-'+limit} items={items} mode={mode}/>}
 </View>;
}
const s=StyleSheet.create({page:{flex:1,padding:12,paddingTop:36,gap:8,backgroundColor:'#f8fafc'},title:{fontSize:22,fontWeight:'bold'},row:{height:ROW_HEIGHT,flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:'#ddd',padding:6,gap:8},image:{width:94,height:74,backgroundColor:'#ddd'},buttons:{flexDirection:'row',flexWrap:'wrap',gap:6},panel:{padding:8,backgroundColor:'#dbeafe',gap:4}});