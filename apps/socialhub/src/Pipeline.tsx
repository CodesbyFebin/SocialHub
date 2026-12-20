import {useEffect,useState} from 'react';
import {CalendarDays,CheckCircle2,Factory,Pause,Play,RefreshCw,ShieldCheck} from 'lucide-react';
import {api,type ConnectionInfo} from './client';
import type {Platform,Post} from '../shared/schema.ts';

type Job={id:string;draftId:string;platform:Platform;caption:string;hasMedia:number;stage:string;mode:string|null;dueAt:number|null;chatId:string|null;receipt:string|null;detail:string;updatedAt:number};
type Pipeline={paused:boolean;telegramEnabled:boolean;jobs:Job[]};
const groups=[{title:'Review / QA',stages:['review']},{title:'Scheduled',stages:['scheduled']},{title:'Publishing queue',stages:['ready','sending','blocked','uncertain']},{title:'Delivery history',stages:['sent','cancelled']}];
const labels:Record<string,string>={review:'Needs approval',scheduled:'Scheduled',ready:'Manual posting due',sending:'Sending',sent:'Provider acknowledged',blocked:'Blocked',uncertain:'Delivery unconfirmed',cancelled:'Cancelled'};
const button='rounded-xl border border-zinc-700 px-3 py-2 text-sm font-semibold disabled:opacity-50';
const field='w-full rounded-xl bg-zinc-800 p-2 text-sm';
function Review({job,enabled,botReady,busy,submit}:{job:Job;enabled:boolean;botReady:boolean;busy:boolean;submit:(body:unknown)=>void}){
 const [date,setDate]=useState(''),[mode,setMode]=useState('manual'),[chat,setChat]=useState(''),[confirm,setConfirm]=useState(false);
 const canSend=enabled&&botReady&&job.platform==='Telegram'&&!job.hasMedia&&job.caption.length<=4096&&!!job.caption.trim();
 return <form className="mt-3 space-y-2 border-t border-zinc-800 pt-3" onSubmit={e=>{e.preventDefault();submit({mode,dueAt:new Date(date).getTime(),confirm,...(mode==='telegram'?{chatId:chat}:{})});}}>
  <label className="block text-xs">Schedule (your local time)<input aria-label="Schedule local time" className={field} type="datetime-local" required value={date} onChange={e=>{setDate(e.target.value);setConfirm(false)}}/></label>
  <label className="block text-xs">Delivery method<select aria-label="Delivery method" className={field} value={mode} onChange={e=>{setMode(e.target.value);setConfirm(false)}}><option value="manual">Manual publishing reminder</option>{canSend&&<option value="telegram">Automatic Telegram text</option>}</select></label>
  {mode==='telegram'&&<label className="block text-xs">Numeric Telegram chat ID<input className={field} pattern="-?[0-9]{1,20}" required value={chat} onChange={e=>{setChat(e.target.value);setConfirm(false)}}/></label>}
  <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>{mode==='telegram'?'I approve sending this exact text to this chat at the selected time using my connected bot.':'I approve this snapshot for manual posting at the selected time.'}</label>
  <button className="grad-bg rounded-xl px-3 py-2 font-bold text-sm" disabled={busy||!confirm||!date||(mode==='telegram'&&!canSend)}>Approve and schedule</button>
 </form>;
}
export function PipelinePanel({demo,connections,drafts,saveStatus}:{demo:boolean;connections:ConnectionInfo[];drafts:Post[];saveStatus:string}){
 const [data,setData]=useState<Pipeline|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[draft,setDraft]=useState('');
 // Refresh on demand to avoid overwriting a newer action with an older poll response.
 const run=async(path='/pipeline',method='GET',body?:unknown)=>{setBusy(true);setError('');try{setData(await api<Pipeline>(path,method,body));}catch(e){setError(e instanceof Error?e.message:'Pipeline unavailable');}finally{setBusy(false)}};
 useEffect(()=>{if(!demo)void run()},[demo]);
 const botReady=connections.some(c=>c.provider==='Telegram'&&c.connection&&!c.connection.paused);
 const remaining=drafts.filter(d=>!data?.jobs.some(j=>j.draftId===d.id));
 return <section className="space-y-4 py-5" aria-label="Content pipeline">
  <div className="flex items-center justify-between gap-2"><h1 className="text-2xl font-extrabold flex items-center gap-2"><Factory className="text-pink-400"/>Content Pipeline</h1>{!demo&&<button aria-label="Refresh pipeline" className={button} disabled={busy} onClick={()=>void run()}><RefreshCw size={16}/></button>}</div>
  <p className="text-sm text-zinc-400">Generate in the factory, review a saved draft, schedule delivery and inspect its real status. Only approved Telegram text can be sent automatically when enabled; other targets are manual reminders.</p>
  <a href="/factory/" className="inline-flex grad-bg rounded-xl gap-2 items-center p-3 text-sm font-bold"><Factory size={16}/> Open AI Shorts &amp; Code2Video Factory</a>
  {demo?<p className="text-sm text-amber-300">Sign in to create a private pipeline. No demo deliveries.</p>:<>
   <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 space-y-2">
    <div className="flex justify-between gap-2 items-center"><h2 className="font-bold flex gap-2 items-center"><ShieldCheck size={18}/> Delivery controls</h2>{data&&<button className={button+' flex gap-1 items-center'} disabled={busy} onClick={()=>void run('/pipeline/control','PATCH',{paused:!data.paused})}>{data.paused?<><Play size={16}/>Resume</>:<><Pause size={16}/>Pause queue</>}</button>}</div>
    <p className="text-xs text-zinc-400">{data?.paused?'Queue paused.':'Queue available.'} Pausing stops new scheduled actions, not in-flight requests or direct sends. Expired Telegram schedules are blocked.</p>
    <p className="text-xs text-zinc-300">Telegram scheduler: {data?.telegramEnabled?'Enabled by administrator':'Disabled'} · Bot: {botReady?'authorized':'not enabled'}</p>
   </div>
   <form className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 space-y-3" onSubmit={e=>{e.preventDefault();void run('/pipeline','POST',{draftId:draft});setDraft('');}}>
    <h2 className="font-bold flex gap-2 items-center"><CalendarDays size={18}/> Add saved draft to review</h2>
    <label className="block text-sm">Private draft<select aria-label="Private draft" className={field} value={draft} onChange={e=>setDraft(e.target.value)} required><option value="">Select a saved draft</option>{remaining.map(d=><option key={d.id} value={d.id}>{d.platform}: {d.caption.slice(0,90)||'Media draft'}</option>)}</select></label>
    <p className="text-xs text-zinc-400">The caption is snapshotted for approval. Later edits do not modify this item. Media stays in your private draft.</p>
    <button className={button} disabled={!draft||busy||!data||saveStatus!=='Saved'}>Add to review</button>{!remaining.length&&<p className="text-xs text-zinc-400">Create and save a draft or import a verified factory video first.</p>}
   </form>
   {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
   {groups.map(g=>{const jobs=data?.jobs.filter(j=>g.stages.includes(j.stage))??[];return <section key={g.title} className="rounded-2xl border border-zinc-800 p-3 space-y-2"><h2 className="font-bold flex items-center justify-between">{g.title}<span className="text-zinc-400 text-xs">{jobs.length}</span></h2>{!jobs.length&&<p className="text-sm text-zinc-500">No items</p>}
    {jobs.map(j=><article key={j.id} className="rounded-xl bg-zinc-900 p-3 space-y-2"><div className="flex items-center justify-between gap-2"><span className="text-xs text-pink-300 font-bold">{j.platform}</span><span className={'text-xs font-semibold '+(j.stage==='sent'?'text-emerald-400':j.stage==='uncertain'||j.stage==='blocked'?'text-amber-300':'text-zinc-300')}>{j.stage==='sent'&&<CheckCircle2 size={12} className="inline mr-1"/>}{labels[j.stage]}</span></div><p className="text-sm break-words whitespace-pre-wrap">{j.caption||'Media draft'}</p>{j.hasMedia!==0&&<p className="text-xs text-zinc-400">Includes private media; manual publishing only.</p>}{j.dueAt&&<p className="text-xs text-zinc-400">{new Date(j.dueAt).toLocaleString()} · {j.mode==='manual'?'Manual reminder':'Telegram text'}</p>}{j.detail&&<p className="text-xs text-zinc-400">{j.detail}</p>}{j.receipt&&<p className="text-xs break-all text-emerald-300">Provider receipt: {j.receipt}</p>}
    {j.stage==='review'&&<Review job={j} enabled={!!data?.telegramEnabled&&!data.paused} botReady={botReady} busy={busy} submit={body=>void run('/pipeline/'+j.id+'/approve','POST',body)}/>}
    {['review','scheduled','ready','blocked'].includes(j.stage)&&<button className={button+' text-red-300'} disabled={busy} onClick={()=>void run('/pipeline/'+j.id+'/cancel','POST')}>Cancel item</button>}</article>)}</section>})}
  </>}
 </section>;
}
