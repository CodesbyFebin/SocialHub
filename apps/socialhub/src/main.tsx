import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {api,oauth,ApiError} from './client';
import type {Account,Snapshot,ConnectionInfo} from './client';
import {initialState} from '../shared/schema.ts';
import './index.css';
class ErrorBoundary extends React.Component<{children:React.ReactNode},{error:boolean}>{
 state={error:false};static getDerivedStateFromError(){return {error:true};}
 render(){return this.state.error?<main className="p-6"><h1>SocialHub could not render</h1><p>Your saved data was not changed.</p><button onClick={()=>location.reload()}>Reload</button></main>:this.props.children}
}
function Root(){
 const [account,setAccount]=useState<Account|null>(null),[snapshot,setSnapshot]=useState<Snapshot|null>(null),[connections,setConnections]=useState<ConnectionInfo[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[register,setRegister]=useState(false),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[invite,setInvite]=useState(''),[demo,setDemo]=useState(false),[config,setConfig]=useState({googleOAuth:false,registrationOpen:true,registrationInviteRequired:false});
 const load=async()=>{setLoading(true);setError('');try{setConfig(await api('/config'));const a=await api<Account>('/auth/me');const [s,c]=await Promise.all([api<Snapshot>('/state'),api<ConnectionInfo[]>('/connections')]);setAccount(a);setSnapshot(s);setConnections(c);}catch(e){setAccount(null);setSnapshot(null);if(!(e instanceof ApiError&&e.status===401))setError(e instanceof Error?e.message:'Could not connect');}finally{setLoading(false);}};
 useEffect(()=>{void load();},[]);
 const signOut=async()=>{try{await api('/auth/logout','POST');setAccount(null);setSnapshot(null);setConnections([]);setDemo(false);}catch(e){setError(String(e));}};
 if(loading)return <main className="p-10 text-center" role="status">Loading SocialHub…</main>;
 if(demo)return <App key="sample" initial={{state:initialState('Sample User','sample'),revision:0}} demo account={{id:'sample',name:'Sample User',email:'Sample preview'}} connections={[]} onConnections={setConnections} onSignOut={()=>{setDemo(false);void load()}} onSample={()=>{setDemo(false);void load()}}/>;
 if(account&&snapshot)return <App key={account.id} initial={snapshot} account={account} connections={connections} onConnections={setConnections} onSignOut={signOut} onSample={()=>setDemo(true)}/>;
 const oauthStatus=new URLSearchParams(location.search).get('oauth');
 return <main className="min-h-screen grid place-items-center p-5"><div className="w-full max-w-md border border-zinc-800 bg-zinc-900 rounded-3xl p-7 shadow-xl">
 <p className="text-xs text-zinc-400">CodesbyFebin</p><h1 className="text-4xl grad-text font-extrabold">SocialHub 5.0</h1><p className="mt-3 text-zinc-400">Your private social workspace and content production engine. One account, individually authorized platform connections.</p>
 <form className="mt-6 space-y-3" onSubmit={async e=>{e.preventDefault();setError('');setLoading(true);try{await api('/auth/'+(register?'register':'login'),'POST',register?{name,email,password,...(config.registrationInviteRequired?{invite}:{})}:{email,password});setPassword('');setInvite('');await load();}catch(e){setError(e instanceof Error?e.message:'Sign in failed');setLoading(false);}}}>
 {register&&<label className="block text-sm">Display name<input className="block w-full rounded-xl p-3 bg-zinc-800 mt-1" value={name} onChange={e=>setName(e.target.value)} maxLength={80} required/></label>}
 <label className="block text-sm">Email<input className="block w-full rounded-xl p-3 bg-zinc-800 mt-1" value={email} onChange={e=>setEmail(e.target.value)} type="email" autoComplete="email" required/></label>
 <label className="block text-sm">Password<input className="block w-full rounded-xl p-3 bg-zinc-800 mt-1" value={password} onChange={e=>setPassword(e.target.value)} type="password" minLength={12} maxLength={128} autoComplete={register?'new-password':'current-password'} required/></label>
 {register&&config.registrationInviteRequired&&<label className="block text-sm">Registration invitation<input className="block w-full rounded-xl p-3 bg-zinc-800 mt-1" type="password" autoComplete="off" value={invite} onChange={e=>setInvite(e.target.value)} required/></label>}
 <button className="grad-bg w-full rounded-full p-3 font-bold">{register?'Create private account':'Sign in'}</button>
 </form>
 {config.registrationOpen&&<button className="text-pink-300 text-sm mt-3" onClick={()=>setRegister(!register)}>{register?'Already registered? Sign in':'Create an account'}</button>}
 <button disabled={!config.googleOAuth} className="w-full border border-zinc-700 rounded-full p-3 mt-4 font-bold" onClick={()=>void oauth('login').catch(e=>setError(e.message))}>Continue with Google{!config.googleOAuth?' (setup required)':''}</button>
 <button className="w-full rounded-full p-3 mt-2 text-sm text-zinc-400" onClick={()=>setDemo(true)}>Explore sample preview (not connected)</button>
 {(error||oauthStatus&&oauthStatus!=='success')&&<p className="text-red-300 mt-3 text-sm" role="alert">{error||({existing:'An account with this email exists. Sign in using its original method.',cancelled:'Consent cancelled.',closed:'Registration is closed.',failed:'Google sign-in could not be verified.'} as Record<string,string>)[oauthStatus!]||'Authorization incomplete'}</p>}
 </div></main>;
}
createRoot(document.getElementById('root')!).render(<ErrorBoundary><Root/></ErrorBoundary>);
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
