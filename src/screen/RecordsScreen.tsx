import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Button,FlatList,Modal,Pressable,ScrollView,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {ALLOW_CREATE,FIELDS,COLLECTION,TOGGLE_KEY,UI,Row,createRecord,changeRecord,toggleRecord,removeRecord,listenRecords,selectRows,statistics,fieldText} from '../records';
type Form=Record<string,string|boolean>;
function initialForm():Form{
  const next:Form={};
  FIELDS.forEach(f=>{next[f.key]=f.kind==='boolean'?false:'';});
  return next;
}
export default function RecordsScreen({uid}:{uid:string}){
  const [rows,setRows]=useState<Row[]>([]);
  const [form,setForm]=useState<Form>(initialForm);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [formOpen,setFormOpen]=useState(false);
  const [detailId,setDetailId]=useState<string|null>(null);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState<string|null>(null);
  const [sort,setSort]=useState<'none'|'asc'|'desc'>(UI.defaultSort);
  const [error,setError]=useState('');
  const [loadError,setLoadError]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    let alive=true;
    setRows([]);setLoading(true);setLoadError('');
    let unsub=()=>{};
    try{unsub=listenRecords(uid,next=>{if(alive){setRows(next);setLoading(false);setLoadError('');}},msg=>{if(alive){setLoadError(msg);setLoading(false);}});}
    catch(e){setLoadError(String(e));setLoading(false);}
    return ()=>{alive=false;unsub();};
  },[uid]);
  function clear(){setEditingId(null);setForm(initialForm());setError('');setFormOpen(false);}
  function openAdd(){clear();setFormOpen(true);}
  function edit(row:Row){
    const next=initialForm();
    FIELDS.forEach(f=>{const v=row.data[f.key];next[f.key]=f.kind==='boolean'?v===true:String(v??'');});
    setForm(next);setEditingId(row.id);setError('');setDetailId(null);setFormOpen(true);
  }
  async function save(){
    if(lock.current||(!editingId&&!ALLOW_CREATE))return;
    lock.current=true;setBusy(true);setError('');
    try{if(editingId)await changeRecord(uid,editingId,form);else await createRecord(uid,form);clear();}
    catch(e){setError(String(e));Alert.alert('Save error',String(e));}
    finally{lock.current=false;setBusy(false);}
  }
  async function remove(id:string){
    if(lock.current)return;
    lock.current=true;setBusy(true);
    try{await removeRecord(uid,id);if(editingId===id)clear();if(detailId===id)setDetailId(null);}
    catch(e){Alert.alert('Delete error',String(e));}
    finally{lock.current=false;setBusy(false);}
  }
  async function toggle(row:Row){
    if(TOGGLE_KEY===null||lock.current)return;
    const key=TOGGLE_KEY;
    lock.current=true;setBusy(true);
    try{await toggleRecord(uid,row.id,key,row.data[key]);if(editingId===row.id)clear();}
    catch(e){Alert.alert('Update error',String(e));}
    finally{lock.current=false;setBusy(false);}
  }
  function confirm(row:Row){Alert.alert('Delete record?','Are you sure?',[
    {text:'Cancel',style:'cancel'},
    {text:'Delete',style:'destructive',onPress:()=>{void remove(row.id);}},
  ]);}
  function change(key:string,v:string|boolean){setForm(old=>({...old,[key]:v}));setError('');}
  const filtered=selectRows(rows,UI.search?search:'',UI.filterKey,filter,UI.sortKey,sort);
  const stats=statistics(UI.statsScope==='all'?rows:filtered,UI.statsKey,UI.multiplyKey);
  const filterField=FIELDS.find(f=>f.key===UI.filterKey);
  const filterOptions=filterField?.options??(filterField?.kind==='boolean'?['true','false']:Array.from(new Set(rows.map(r=>String(r.data[UI.filterKey??'']??'')).filter(Boolean))));
  const detail=rows.find(r=>r.id===detailId);
  const title=UI.title||COLLECTION;
  const formView=<View style={s.card}>
    <Text style={s.heading}>{editingId?UI.editTitle:UI.title}</Text>
    {!!error&&<Text style={s.error}>{error}</Text>}
    {FIELDS.filter(f=>editingId===null||f.edit).map(f=><View key={f.key} style={{gap:4}}>
      <Text>{f.label}{f.required===false?' (optional)':' *'}</Text>
      {f.kind==='boolean'?<Switch value={form[f.key]===true} disabled={busy} onValueChange={v=>change(f.key,v)}/>:
        f.options?<View style={s.choices}>{f.options.map(option=><Pressable key={option} disabled={busy} onPress={()=>change(f.key,option)} style={[s.chip,form[f.key]===option&&s.selected]}><Text style={form[f.key]===option?s.selectedText:undefined}>{option}</Text></Pressable>)}{f.required===false&&<Button title="Clear" disabled={busy} onPress={()=>change(f.key,'')}/>}</View>:
        <TextInput style={[s.input,f.multiline&&{minHeight:70,textAlignVertical:'top'}]} value={String(form[f.key]??'')} editable={!busy}
          placeholder={f.format==='date'?'YYYY-MM-DD':f.label} multiline={f.multiline===true} keyboardType={f.kind==='number'?'numeric':'default'} onChangeText={v=>change(f.key,v)}/>}
    </View>)}
    <Button title={busy?'Saving...':editingId?'Update':'Save'} onPress={save} disabled={busy}/>
    {(editingId!==null||UI.layout!=='inline')&&<Button title="Cancel" onPress={clear} disabled={busy}/>}
  </View>;
  if(UI.layout==='screen'&&formOpen)return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{formView}</ScrollView>;
  const header=<View style={{gap:8,paddingBottom:8}}>
    <Text style={s.title}>{title}</Text>
    {!!loadError&&<Text style={s.error}>{loadError}</Text>}
    {loading&&<ActivityIndicator/>}
    {UI.search&&<TextInput style={s.input} value={search} onChangeText={setSearch} placeholder="Search"/>}
    {filterField&&<View style={s.choices}>
      <Text style={s.heading}>{filterField.label}</Text>
      <Pressable onPress={()=>setFilter(null)} style={[s.chip,filter===null&&s.selected]}><Text style={filter===null?s.selectedText:undefined}>All</Text></Pressable>
      {filterOptions.map(v=><Pressable key={v} onPress={()=>setFilter(v)} style={[s.chip,filter===v&&s.selected]}><Text style={filter===v?s.selectedText:undefined}>{v}</Text></Pressable>)}
    </View>}
    {UI.sortKey!==null&&<View style={s.choices}>
      <Text>Sort:</Text>{(['none','asc','desc'] as const).map(v=><Pressable key={v} onPress={()=>setSort(v)} style={[s.chip,sort===v&&s.selected]}><Text style={sort===v?s.selectedText:undefined}>{v==='none'?'Default':v==='asc'?'ASC':'DESC'}</Text></Pressable>)}
    </View>}
    {UI.showCount&&<Text>Showing {filtered.length} / {rows.length}</Text>}
    {UI.statsKey!==null&&<View style={s.card}><Text>{UI.statsScope==='all'?'All records':'Filtered records'}: {UI.statsKey}</Text><Text>Count: {stats.count} | Sum: {stats.sum.toFixed(2)}</Text><Text>Avg: {stats.average?.toFixed(2)??'--'} | Min: {stats.min??'--'} | Max: {stats.max??'--'}</Text>{UI.multiplyKey!==null&&<Text>Total value: {stats.total.toFixed(2)}</Text>}</View>}
    {UI.layout==='inline'&&(ALLOW_CREATE||editingId!==null)&&formView}
    {UI.layout!=='inline'&&ALLOW_CREATE&&!UI.fab&&<Button title="+ Add" onPress={openAdd} disabled={busy}/>}
  </View>;
  function actions(row:Row){return <View style={s.actions}>
    {TOGGLE_KEY!==null&&<Button title={row.data[TOGGLE_KEY]===true?'Undo':'Mark done'} onPress={()=>toggle(row)} disabled={busy}/>}
    {UI.edit&&FIELDS.some(f=>f.edit)&&<Button title="Edit" onPress={()=>edit(row)} disabled={busy}/>}
    {UI.remove&&<Button title="Delete" color="#b91c1c" onPress={()=>confirm(row)} disabled={busy}/>}
  </View>;}
  return <View style={s.page}>
    <FlatList style={{flex:1}} contentContainerStyle={s.content} data={filtered} keyExtractor={item=>item.id} keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header} ListEmptyComponent={!loading?<Text>No records</Text>:null}
      renderItem={({item})=><View style={s.card}>
        <Pressable disabled={!UI.detail} onPress={()=>setDetailId(item.id)}>
          <View style={UI.rowStyle==='row'?s.row:undefined}>
            {FIELDS.filter(f=>UI.cardKeys.length===0||UI.cardKeys.includes(f.key)).map(f=><Text key={f.key}>{f.label}: {fieldText(item.data[f.key])}</Text>)}
          </View>{UI.detail&&<Text style={{color:UI.accent}}>View details</Text>}
        </Pressable>{actions(item)}
      </View>}/>
    {UI.layout!=='inline'&&ALLOW_CREATE&&UI.fab&&<Pressable accessibilityLabel="Add record" disabled={busy} onPress={openAdd} style={s.fab}><Text style={{fontSize:28,color:'white'}}>+</Text></Pressable>}
    <Modal visible={UI.layout==='modal'&&formOpen} transparent animationType="slide" onRequestClose={()=>{if(!busy)clear();}}>
      <View style={s.overlay}><ScrollView style={s.sheet} keyboardShouldPersistTaps="handled">{formView}</ScrollView></View>
    </Modal>
    <Modal visible={detailId!==null&&UI.detail} transparent onRequestClose={()=>setDetailId(null)}>
      <View style={s.overlay}><ScrollView style={s.sheet}>
        <Text style={s.title}>Details</Text>
        {detail?<View style={s.card}>{FIELDS.map(f=><Text key={f.key}>{f.label}: {fieldText(detail.data[f.key])}</Text>)}{actions(detail)}</View>:<Text>Record no longer exists</Text>}
        <Button title="Close" onPress={()=>setDetailId(null)}/>
      </ScrollView></View>
    </Modal>
  </View>;
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:UI.background},content:{padding:16,paddingTop:40,paddingBottom:90,gap:8},
  title:{fontSize:24,fontWeight:'bold'},heading:{fontSize:17,fontWeight:'bold'},error:{color:'#b91c1c'},
  input:{borderWidth:1,borderColor:'#aaa',backgroundColor:'white',borderRadius:8,padding:10},
  card:{backgroundColor:'white',padding:12,marginBottom:8,borderRadius:10,gap:8},
  choices:{flexDirection:'row',flexWrap:'wrap',gap:6,alignItems:'center'},chip:{padding:8,borderRadius:8,backgroundColor:'#e2e8f0'},
  selected:{backgroundColor:UI.accent},selectedText:{color:'white'},row:{flexDirection:'row',flexWrap:'wrap',gap:12},
  actions:{flexDirection:'row',flexWrap:'wrap',gap:8},overlay:{flex:1,backgroundColor:'#0006',justifyContent:'center',padding:20},
  sheet:{flexGrow:0,maxHeight:'85%',backgroundColor:'white',padding:12,borderRadius:12},
  fab:{position:'absolute',right:22,bottom:22,width:56,height:56,borderRadius:28,backgroundColor:UI.accent,alignItems:'center',justifyContent:'center'},
});
