import {parseRequest,byteSize,caps,fields,MAX_USER_BYTES,type RecordRow} from '../../socialhub/shared/ultimate-records';
declare const __ULTIMATE_OFFLINE__:boolean;
export const OFFLINE=__ULTIMATE_OFFLINE__;
let dbPromise:Promise<IDBDatabase>|undefined;
function database(){
 if(!dbPromise) dbPromise=new Promise((resolve,reject)=>{
  const open=indexedDB.open('codesbyfebin-socialhub-ultimate-v3',1);
  open.onupgradeneeded=()=>{const db=open.result;db.createObjectStore('records',{keyPath:['collection','id']}).createIndex('collection','collection');db.createObjectStore('videos',{keyPath:'id'});};
  open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(new Error('IndexedDB unavailable: '+open.error?.message));
  open.onblocked=()=>reject(new Error('Close other SocialHub tabs before opening this workspace.'));
 });
 return dbPromise;
}
const request=<T>(r:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
const completion=(tx:IDBTransaction)=>new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error??new Error('Storage transaction aborted'))});
async function local(action:string,args:Record<string,unknown>){
 const q=parseRequest({action,args});const db=await database();const tx=db.transaction('records',q.action==='records.list'?'readonly':'readwrite');const done=completion(tx);done.catch(()=>{});
 const store=tx.objectStore('records'),key=[q.collection,q.id];
 try{
  if(q.action==='records.list'){const rows=await request(store.index('collection').getAll(q.collection));await done;return {records:rows.map(({id,value}:RecordRow)=>({id,value}))}}
  const old=await request(store.get(key));
  if(q.action==='records.delete'){if(!old)throw Error('Record not found');await request(store.delete(key));await done;return {ok:true}}
  if(q.action==='records.replace'&&!old)throw Error('Record not found');
  if(q.action==='records.import'){
   const records=q.records??[];
   const all:any[]=await request(store.getAll());
   const existing=new Set(all.filter(r=>r.collection===q.collection).map(r=>r.id));
   const seen=new Set<string>();let created=0,updated=0;
   for(const rec of records){const id=String(rec[fields[q.collection]]);if(seen.has(id))continue;seen.add(id);if(existing.has(id))updated++;else created++;}
   if(existing.size+created>caps[q.collection])throw Error('Collection quota reached');
   let total=all.reduce((sum,r)=>sum+r.bytes,0);
   for(const rec of records){
    const id=String(rec[fields[q.collection]]);const bytes=byteSize(rec);
    const prev=all.find((r:any)=>r.collection===q.collection&&r.id===id);
    total+=bytes-(prev?.bytes??0);
    if(total>MAX_USER_BYTES)throw Error('Workspace metadata quota reached');
    await request(store.put({collection:q.collection,id,value:rec,bytes,updated_at:Date.now()}));
   }
   await done;return {collection:q.collection,received:records.length,created,updated,imported:seen.size};
  }
  const all:any[]=await request(store.getAll());if(!old&&all.filter(r=>r.collection===q.collection).length>=caps[q.collection])throw Error('Collection quota reached');
  const size=byteSize(q.value),total=all.reduce((sum,r)=>sum+r.bytes,0)-(old?.bytes??0)+size;
  if(total>MAX_USER_BYTES)throw Error('Workspace metadata quota reached');
  await request(store.put({collection:q.collection,id:q.id,value:q.value,bytes:size}));await done;return {id:q.id,value:q.value};
 }catch(e){try{tx.abort()}catch{}throw e}
}
export async function api(action:string,args:Record<string,unknown>){
 if(OFFLINE)return local(action,args);
 const res=await fetch('/api/ultimate/records',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json','x-socialhub-request':'1'},body:JSON.stringify({action,args}),signal:AbortSignal.timeout(25000)});
 const data=await res.json().catch(()=>({error:'Unexpected response'}));
 if(!res.ok)throw Error(data.error??'Records request failed');
 return data;
}
export const listRecords=async(collection:string):Promise<RecordRow[]>=> (await api('records.list',{collection})).records;
export async function saveVideo(meta:Record<string,any>,blob:Blob){
 // Hosted media lives in the existing private factory; browser exports stay on this device only.
 // Do not share browser-stored clips across hosted users or persist authenticated media in shared browsers.
 if(!OFFLINE)return;
 const db=await database();const tx=db.transaction('videos','readwrite');const done=completion(tx);done.catch(()=>{});
 try{const store=tx.objectStore('videos');const all=await request(store.getAll());const total=all.reduce((n,r)=>n+r.blob.size,0)+blob.size;if(total>256*1024*1024)throw Error('Browser video library limit (256 MiB). Download and delete old renders.');await request(store.put({id:meta.renderId,meta,blob}));await done}catch(e){try{tx.abort()}catch{}throw e}
}
export async function loadVideos(){
 if(!OFFLINE)return [];
 const db=await database();const tx=db.transaction('videos','readonly');const rows=await request(tx.objectStore('videos').getAll());return rows.map(r=>({...r.meta,url:URL.createObjectURL(r.blob)}));
}
export async function deleteVideo(id:string){
 if(!OFFLINE)return;const db=await database();const tx=db.transaction('videos','readwrite');const done=completion(tx);await request(tx.objectStore('videos').delete(id));await done;
}
