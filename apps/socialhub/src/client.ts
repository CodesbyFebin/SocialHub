import {useEffect,useRef,useState} from 'react';
import type {Persist,Platform} from '../shared/schema.ts';
import paris from './assets/1ccb586917c3af4a-image_9f4031d53d9d.webp';
import phone from './assets/6114c362f134dcc5-image_c930bf7d4c76.webp';
import kerala from './assets/ef96b5a581c35b83-image_d4173b59d9a2.webp';
import studio from './assets/e79c8d150b727dc1-image_b5d672e3d106.webp';
const ims:Record<string,string>={paris,phone,kerala,studio};
export const mediaSrc=(id?:string)=>id?.startsWith('media-')?'/api/media/'+encodeURIComponent(id):ims[id||'']||undefined;
export type Account={id:string;email:string;name:string};
export type Snapshot={state:Persist;revision:number};
export type ConnectionInfo={provider:Platform;configured:boolean;oauthAvailable?:boolean;mode:string;capabilities:string[];note:string;connection:{id:string;label:string;paused:boolean;checkedAt:number}|null};
export class ApiError extends Error{constructor(public status:number,message:string){super(message);}}
export async function api<T=any>(path:string,method='GET',body?:unknown):Promise<T>{
 const response=await fetch('/api'+path,{method,credentials:'same-origin',headers:{'x-socialhub-request':'1',...(body!==undefined?{'content-type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});
 const data=await response.json().catch(()=>({error:'Unexpected server response'}));
 if(!response.ok)throw new ApiError(response.status,data.error||'Request failed');return data as T;
}
/**
 * Versioned API client. Errors carry the server's message so the UI can show
 * exactly which platform or field failed instead of a generic failure.
 */
export async function apiV1<T=any>(path:string,method='GET',body?:unknown,opts:{idempotencyKey?:string}={}):Promise<T>{
 const headers:Record<string,string>={'x-socialhub-request':'1'};
 if(body!==undefined)headers['content-type']='application/json';
 if(opts.idempotencyKey)headers['idempotency-key']=opts.idempotencyKey;
 const response=await fetch('/api/v1'+path,{method,credentials:'same-origin',headers,...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
 const data=await response.json().catch(()=>({error:{message:'Unexpected server response'}}));
 if(!response.ok){
  const payload:any=data?.error??data;
  const message=typeof payload==='string'?payload:payload?.message||'Request failed';
  const err=new ApiError(response.status,message);
  (err as any).details=payload?.details; (err as any).code=payload?.code;
  throw err;
 }
 return data as T;
}
export async function oauthStartV1(platform:string){return apiV1<{url:string;platform:string}>(`/connections/${encodeURIComponent(platform)}/oauth/start`,'POST',{});}
export async function oauth(purpose:'login'|'youtube'|'twitter'){const {url}=await api<{url:string}>(purpose==='twitter'?'/oauth/x/start':'/oauth/google/start','POST',purpose==='twitter'?{}:{purpose});window.location.assign(url);}
export async function uploadMedia(file:File){
 if(file.size>8*1024*1024)throw new Error('Maximum file size is 8 MiB');
 const data=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(new Error('File read failed'));r.readAsDataURL(file);});
 return api<{id:string;mime:string}>('/media','POST',{mime:file.type,data});
}
export function useWorkspaceSave(initial:Snapshot,demo:boolean){
 const [persist,setPersist]=useState(initial.state);
 const [status,setStatus]=useState(demo?'Sample preview':'Saved');
 const [error,setError]=useState('');
 const latest=useRef(initial.state),committed=useRef(initial.state),revision=useRef(initial.revision),busy=useRef(false),stopped=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const flush=async()=>{
  if(demo||busy.current||stopped.current||latest.current===committed.current)return;
  busy.current=true;setStatus('Saving…');const snapshot=latest.current;
  try{const r=await api<{revision:number}>('/state','PUT',{revision:revision.current,state:snapshot});revision.current=r.revision;committed.current=snapshot;setError('');setStatus(latest.current===snapshot?'Saved':'Unsaved changes');}
  catch(e){stopped.current=true;setStatus('Save failed');setError(e instanceof Error?e.message:'Save failed');}
  finally{busy.current=false;if(!stopped.current&&latest.current!==committed.current)void flush();}
 };
 useEffect(()=>{latest.current=persist;if(demo||persist===committed.current)return;setStatus('Unsaved changes');if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void flush(),350);return()=>{if(timer.current)clearTimeout(timer.current);};},[persist,demo]);
 useEffect(()=>{const warn=(e:BeforeUnloadEvent)=>{if(!demo&&latest.current!==committed.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[demo]);
 const retry=()=>{stopped.current=false;setError('');void flush();};
 const exportLocal=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(latest.current,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='socialhub-unsaved.json';a.click();URL.revokeObjectURL(url);};
 return {persist,setPersist,status,error,retry,exportLocal};
}
