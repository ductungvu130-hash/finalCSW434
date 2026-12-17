import {useEffect,useState} from 'react';
import {getAuth,onAuthStateChanged,signInAnonymously} from '@react-native-firebase/auth';
const auth=getAuth();
export default function useAnonymousAuth(){
  const [uid,setUid]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{
    let alive=true;
    let signing=false;
    const unsub=onAuthStateChanged(auth,user=>{
      if(!alive)return;
      if(user){setUid(user.uid);setError('');setLoading(false);return;}
      setUid(null);setLoading(true);
      if(signing)return;
      signing=true;
      signInAnonymously(auth).catch(e=>{
        if(alive){setError(String(e?.message??e));setLoading(false);}
      }).finally(()=>{signing=false;});
    });
    return ()=>{alive=false;unsub();};
  },[]);
  return {uid,loading,error};
}