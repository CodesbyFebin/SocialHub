import {isOpsCollection,opsCollections,resolveProposal,assertOpsMutation} from '../../socialhub/shared/operations';
import {parseRequest,byteSize,caps,MAX_USER_BYTES,type RecordRow,type Collection} from '../../socialhub/shared/ultimate-records';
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
 const q=parseRequest({action,args});const db=await database();const tx=db.transaction('records',['records.list','records.list_operations'].includes(q.action)?'readonly':'readwrite');const done=completion(tx);done.catch(()=>{});
 const store=tx.objectStore('records'),key=[q.collection,q.id];
 try{
  if(q.action==='records.list'){const rows=await request(store.index('collection').getAll(q.collection));await done;return {records:rows.map(({id,value}:RecordRow)=>({id,value}))}}
  const all:any[]=await request(store.getAll());
  if(q.action==='records.list_operations'){const records=Object.fromEntries(opsCollections.map(c=>[c,all.filter(r=>r.collection===c).map(r=>r.value)]));await done;return {records};}
  const lookup=(collection:Collection,id:string)=>all.find(r=>r.collection===collection&&r.id===id)?.value;
  const old=all.find(r=>r.collection===q.collection&&r.id===q.id);
  function references(collection:Collection,value:Record<string,any>){
   if(isOpsCollection(collection)&&collection!=='ops_brands'&&!lookup('ops_brands',value.brandId))throw Error('Brand not found');
   if(collection==='ops_drafts'&&value.characterId){const c=lookup('ops_characters',value.characterId);if(!c||c.brandId!==value.brandId)throw Error('Character not found in this brand');}
  }
  async function write(collection:Collection,id:string,value:Record<string,any>){
   const before=all.find(r=>r.collection===collection&&r.id===id),size=byteSize(value);
   if(!before&&all.filter(r=>r.collection===collection).length>=caps[collection])throw Error('Collection quota reached');
   if(all.reduce((sum,r)=>sum+r.bytes,0)-(before?.bytes??0)+size>MAX_USER_BYTES)throw Error('Workspace metadata quota reached');
   const row={collection,id,value,bytes:size};await request(store.put(row));
   if(before)all[all.indexOf(before)]=row;else all.push(row);
  }
  if(q.action==='records.execute'||q.action==='records.reject'){
   if(!old)throw Error('Proposal not found');
   if(old.value.status!=='pending'){if(q.action==='records.execute'&&old.value.status==='executed'){await done;return {id:q.id,value:old.value};}throw Error('Proposal has already been decided');}
   let result:{collection:string;id:string}|null=null;
   if(q.action==='records.execute'){
    const effect=resolveProposal(old.value,lookup);references(effect.collection,effect.value);
    if(old.value.proposal.tool==='create_draft'&&lookup(effect.collection,effect.id))throw Error('Draft identifier already exists');
    await write(effect.collection,effect.id,effect.value);result={collection:effect.collection,id:effect.id};
   }
   const value={...old.value,status:result?'executed':'rejected',decidedAt:new Date().toISOString(),result};
   await write(q.collection,q.id,value);await done;return {id:q.id,value};
  }
  if(q.action==='records.delete'){
   if(!old)throw Error('Record not found');
   if(q.collection==='ops_brands'&&all.some(r=>opsCollections.includes(r.collection)&&r.collection!=='ops_brands'&&r.value.brandId===q.id)||q.collection==='ops_characters'&&all.some(r=>r.collection==='ops_drafts'&&r.value.characterId===q.id))throw Error('Remove dependent records before deleting');
   await request(store.delete(key));await done;return {ok:true};
  }
  if(q.action==='records.replace'&&!old)throw Error('Record not found');
  if(q.collection==='ops_requests'&&old){if(JSON.stringify(q.value)===JSON.stringify(old.value)){await done;return {id:q.id,value:old.value};}throw Error('Proposal is immutable; create a new request');}
  references(q.collection,q.value!);
  if(old&&isOpsCollection(q.collection)&&q.collection!=='ops_brands'&&old.value.brandId!==q.value!.brandId)throw Error('Record brand cannot change');
  if(isOpsCollection(q.collection))assertOpsMutation(q.collection,q.value!,old?.value);
  await write(q.collection,q.id,q.value!);await done;return {id:q.id,value:q.value};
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
