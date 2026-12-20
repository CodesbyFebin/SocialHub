import {useState} from 'react';
import {CheckCircle2,Link2,Pause,RefreshCw,Send,Trash2} from 'lucide-react';
import type {ConnectionInfo} from './client';
import {api,oauth} from './client';
import type {Platform} from '../shared/schema.ts';
const labels:Record<Platform,string>={Instagram:'Instagram',YouTube:'YouTube',Facebook:'Facebook',Twitter:'X / Twitter',Telegram:'Telegram Bot',TikTok:'TikTok',LinkedIn:'LinkedIn',Pinterest:'Pinterest',Threads:'Threads',Reddit:'Reddit',WhatsApp:'WhatsApp',Discord:'Discord'};
const colors:Record<Platform,string>={Instagram:'#e1306c',YouTube:'#ef4444',Facebook:'#1877f2',Twitter:'#52525b',Telegram:'#37aee2',TikTok:'#27272a',LinkedIn:'#0a66c2',Pinterest:'#e60023',Threads:'#444',Reddit:'#ff4500',WhatsApp:'#128c7e',Discord:'#5865f2'};
export function ConnectionsPanel({items,onChange,onlyConnected,onToggle,disabled=false,selected}: {items:ConnectionInfo[];onChange:(i:ConnectionInfo[])=>void;onlyConnected:boolean;onToggle:()=>void;disabled?:boolean;selected?:Platform|null}){
 const [editing,setEditing]=useState<Platform|null>(selected||null);
 const [token,setToken]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState(false);
 const [chatId,setChatId]=useState(''),[message,setMessage]=useState(''),[confirm,setConfirm]=useState(false);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setNotice('');setError(false);try{await fn();}catch(e){setError(true);setNotice(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}};
 const change=async(provider:Platform,op:string,method='POST',body?:unknown)=>{await run(async()=>{const result=await api<ConnectionInfo[]>('/connections/'+provider+op,method,body);onChange(result);setNotice('Account settings updated.');});};
 return <section className="space-y-3" aria-label="Connected accounts">
  <h2 className="font-extrabold text-lg">Connected Accounts</h2>
  <p className="text-sm text-zinc-400">Sign in with Google, then authorize each platform independently. An email address cannot discover or sign in to other accounts. Identity checks are not full feed or inbox access.</p>
  {disabled?<p className="text-amber-300">Sample preview — real connections are disabled.</p>:null}
  <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={onlyConnected} onChange={onToggle}/> Only show targets with an enabled connection</label>
  {items.length===0&&<p className="text-sm text-zinc-400">No connector metadata loaded.</p>}
  {items.map(i=><article key={i.provider} className="bg-zinc-900 rounded-2xl p-3 border border-zinc-800">
   <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white" style={{background:colors[i.provider]}}>{i.provider==='Twitter'?'X':i.provider.slice(0,2).toUpperCase()}</span>
    <div className="flex-1 min-w-0"><h3 className="font-bold">{labels[i.provider]}</h3><p className="text-xs text-zinc-400 break-words">{i.connection?i.connection.label:'Not authorized'}</p></div>
    <span className={'text-xs font-semibold '+(i.connection&&!i.connection.paused?'text-green-400':'text-zinc-400')}>{i.connection?(i.connection.paused?'Paused':'Identity verified'):i.mode==='planned'?'Planning only':i.configured?'Ready to authorize':'Setup required'}</span></div>
   <p className="text-xs text-zinc-400 mt-2">{i.note}</p>
   {i.connection&&<p className="text-xs text-zinc-500 mt-1">Last verified: {new Date(i.connection.checkedAt).toLocaleString()}</p>}
   <div className="flex gap-2 flex-wrap mt-3">
   {!i.connection&&i.mode!=='planned'&&<button disabled={disabled||busy||!i.configured} className="bg-pink-600 rounded-full px-3 py-1.5 text-xs font-bold flex gap-1 items-center" onClick={()=>i.mode==='oauth'?void run(()=>oauth('youtube')):(setEditing(i.provider),setToken(''))}><Link2 size={14}/> {i.mode==='oauth'?'Connect Google / YouTube':'Authorize account'}</button>}
   {!i.connection&&i.provider==='Twitter'&&i.oauthAvailable&&<button disabled={busy||disabled} className="grad-bg rounded-full px-3 py-1.5 text-xs font-bold" onClick={()=>void run(()=>oauth('twitter'))}>Authorize with X</button>}
   {i.connection&&<>
    <button className="border border-zinc-700 rounded-full px-3 py-1.5 text-xs flex gap-1" disabled={busy||disabled||i.connection.paused} onClick={()=>void change(i.provider,'/check')}><RefreshCw size={14}/> Verify now</button>
    <button className="border border-zinc-700 rounded-full px-3 py-1.5 text-xs flex gap-1" disabled={busy||disabled} onClick={()=>void change(i.provider,'','PATCH',{paused:!i.connection!.paused})}><Pause size={14}/> {i.connection.paused?'Enable':'Pause'}</button>
    <button className="border border-red-900 text-red-300 rounded-full px-3 py-1.5 text-xs flex gap-1" disabled={busy||disabled} onClick={()=>{if(window.confirm('Remove this credential from SocialHub? Revoke provider access separately if required.'))void change(i.provider,'','DELETE');}}><Trash2 size={14}/> Disconnect</button>
   </>}
   </div>
   {editing===i.provider&&!i.connection&&i.mode!=='oauth'&&i.mode!=='planned'&&<form className="mt-3 space-y-2" onSubmit={e=>{e.preventDefault();void run(async()=>{const result=await api<ConnectionInfo[]>('/connections/'+i.provider+'/token','POST',{token});setToken('');setEditing(null);onChange(result);setNotice('Account identity verified by the provider.');});}}>
    <p className="text-xs text-zinc-400">Use an authorized {i.provider==='Telegram'?'bot token':'user-context access token'} from the official provider developer portal. Never enter your platform password.</p>
    <input className="w-full rounded-xl p-2 bg-zinc-800" aria-label={labels[i.provider]+' access token'} type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} required minLength={16}/>
    <button className="bg-pink-600 rounded-xl px-3 py-2 text-sm font-bold" disabled={busy||disabled}>Verify and connect</button> <button type="button" className="text-sm" onClick={()=>{setToken('');setEditing(null);}}>Cancel</button>
   </form>}
   {i.provider==='Telegram'&&i.connection&&!i.connection.paused&&<form className="mt-3 space-y-2 border-t border-zinc-800 pt-3" onSubmit={e=>{e.preventDefault();void run(async()=>{const r=await api('/connections/Telegram/send','POST',{chatId,text:message,confirm});setNotice('Telegram acknowledged message ID '+r.messageId);setMessage('');setConfirm(false);});}}>
    <h4 className="font-semibold text-sm flex gap-2 items-center"><Send size={15}/> Send real bot message</h4>
    <input className="bg-zinc-800 p-2 rounded-xl w-full" aria-label="Telegram chat ID" value={chatId} onChange={e=>setChatId(e.target.value)} placeholder="Chat ID or @channel" required/>
    <textarea className="bg-zinc-800 p-2 rounded-xl w-full" aria-label="Telegram message" value={message} onChange={e=>setMessage(e.target.value)} maxLength={4096} required/>
    <label className="flex gap-2 text-xs"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> I authorize sending this message to the specified chat.</label>
    <button disabled={busy||disabled||!confirm} className="grad-bg rounded-full px-4 py-2 text-sm font-bold">Send via Telegram</button>
   </form>}
  </article>)}
  {notice&&<p role="status" className={error?'text-red-300':'text-green-300'}>{notice}</p>}
 </section>;
}
