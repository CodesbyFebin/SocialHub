import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {api,oauth,ApiError} from './client';
import type {Account,Snapshot,ConnectionInfo} from './client';
import {initialState} from '../shared/schema.ts';
import {Landing} from './Landing';
import './index.css';
class ErrorBoundary extends React.Component<{children:React.ReactNode},{error:boolean}>{
 state={error:false};static getDerivedStateFromError(){return {error:true};}
 render(){return this.state.error?<main className="p-6"><h1>SocialHub could not render</h1><p>Your saved data was not changed.</p><button onClick={()=>location.reload()}>Reload</button></main>:this.props.children}
}
function Root(){
 const [account,setAccount]=useState<Account|null>(null),[snapshot,setSnapshot]=useState<Snapshot|null>(null),[connections,setConnections]=useState<ConnectionInfo[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[register,setRegister]=useState(false),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[invite,setInvite]=useState(''),[demo,setDemo]=useState(false),[config,setConfig]=useState({googleOAuth:false,registrationOpen:true,registrationInviteRequired:false});
 const [mfaChallenge,setMfaChallenge]=useState<string|null>(null),[mfaCode,setMfaCode]=useState('');
 const load=async()=>{setLoading(true);setError('');try{setConfig(await api('/config'));const a=await api<Account>('/auth/me');const [s,c]=await Promise.all([api<Snapshot>('/state'),api<ConnectionInfo[]>('/connections')]);setAccount(a);setSnapshot(s);setConnections(c);}catch(e){setAccount(null);setSnapshot(null);if(!(e instanceof ApiError&&e.status===401))setError(e instanceof Error?e.message:'Could not connect');}finally{setLoading(false);}};
 useEffect(()=>{void load();},[]);
 const signOut=async()=>{try{await api('/auth/logout','POST');setAccount(null);setSnapshot(null);setConnections([]);setDemo(false);}catch(e){setError(String(e));}};
 if(loading&&!busy)return <main className="p-10 text-center" role="status">Loading SocialHub…</main>;
 if(demo)return <App key="sample" initial={{state:initialState('Sample User','sample'),revision:0}} demo account={{id:'sample',name:'Sample User',email:'Sample preview'}} connections={[]} onConnections={setConnections} onSignOut={()=>{setDemo(false);void load()}} onSample={()=>{setDemo(false);void load()}}/>;
 if(account&&snapshot)return <App key={account.id} initial={snapshot} account={account} connections={connections} onConnections={setConnections} onSignOut={signOut} onSample={()=>setDemo(true)}/>;
 const oauthStatus=new URLSearchParams(location.search).get('oauth');
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();setError('');setBusy(true);
  try{
   const result=await api<{mfa_required?:boolean;challenge?:string}>('/auth/'+(register?'register':'login'),'POST',register?{name,email,password,...(config.registrationInviteRequired?{invite}:{})}:{email,password});
   if(result?.mfa_required&&result.challenge){setMfaChallenge(result.challenge);setMfaCode('');return;}
   setPassword('');setInvite('');await load();
  }catch(err){setError(err instanceof Error?err.message:'Sign in failed');}
  finally{setBusy(false);}
 };
 const submitMfa=async(e:React.FormEvent)=>{
  e.preventDefault();if(!mfaChallenge)return;setError('');setBusy(true);
  try{
   await api('/auth/login/mfa','POST',{challenge:mfaChallenge,code:mfaCode.trim()});
   setMfaChallenge(null);setMfaCode('');setPassword('');await load();
  }catch(err){setError(err instanceof Error?err.message:'That code is not valid');}
  finally{setBusy(false);}
 };
 const change=(field:'name'|'email'|'password'|'invite',value:string)=>{
  if(field==='name')setName(value);else if(field==='email')setEmail(value);else if(field==='password')setPassword(value);else setInvite(value);
 };
 return <Landing
  mode={register?'register':'signin'}
  config={config}
  values={{name,email,password,invite}}
  onChange={change}
  onSubmit={submit}
  onToggleMode={()=>setRegister(!register)}
  onGoogle={()=>void oauth('login').catch(err=>setError(err instanceof Error?err.message:'Google sign-in failed'))}
  onSample={()=>setDemo(true)}
  error={error}
  busy={busy}
  oauthStatus={oauthStatus}
  mfaChallenge={mfaChallenge}
  mfaCode={mfaCode}
  onMfaCodeChange={setMfaCode}
  onMfaSubmit={submitMfa}
  onMfaCancel={()=>{setMfaChallenge(null);setMfaCode('');setError('');}}
 />;
}
createRoot(document.getElementById('root')!).render(<ErrorBoundary><Root/></ErrorBoundary>);
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
