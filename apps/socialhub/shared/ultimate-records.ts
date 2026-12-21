import {opsCollections,opsFields,isOpsCollection,validateOps} from './operations.ts';
// Shared untrusted-data boundary for browser IndexedDB and authenticated SQLite.
export const collections=['episodes','channels','drafts','projects','renders',...opsCollections] as const;
export type Collection=typeof collections[number];
export type Value=Record<string,any>;
export type RecordRow={id:string;value:Value};
export const fields:Record<Collection,string>={episodes:'episodeId',channels:'channelId',drafts:'draftId',projects:'projectId',renders:'renderId',...opsFields};
export const MAX_RECORD_BYTES=160_000, MAX_USER_BYTES=64*1024*1024;
export const caps:Record<Collection,number>={episodes:2500,channels:7,drafts:2000,projects:500,renders:1000,ops_brands:30,ops_characters:250,ops_drafts:2000,ops_inbox:1500,ops_metrics:2000,ops_assets:1000,ops_rules:100,ops_requests:500};
export const channelIds=['mind-dopamine','kids-story','daily-humour','betta-daily','horror-comedy','all-stories','monopoly-test'];
const platformIds=['instagram','youtube','facebook','x','telegram','tiktok','linkedin','pinterest','threads','reddit','whatsapp','discord'];
const imageIds=['mind-brain','kids-appu','humour-tea','betta','horror-ghost','monopoly-hero','monopoly-scene-1','monopoly-scene-2','monopoly-scene-3','romance-drama','thriller-mystery','scifi-fantasy'];
const fail=(m:string):never=>{throw new Error(m)};
const object=(x:unknown):x is Value=>!!x&&typeof x==='object'&&!Array.isArray(x);
const str=(x:unknown,max:number,min=0)=>typeof x==='string'&&x.length>=min&&x.length<=max;
const day=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const clock=(x:unknown)=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const finite=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const ident=(x:unknown)=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,160}$/.test(x);
const pick=(v:Value,keys:string[])=>Object.fromEntries(keys.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]]));
export const byteSize=(value:unknown)=>new TextEncoder().encode(JSON.stringify(value)).byteLength;
export function collectionOf(x:unknown):Collection{if(typeof x!=='string'||!collections.includes(x as Collection))fail('Unknown collection');return x as Collection}
export function validateValue(collection:Collection,raw:unknown):Value{
 if(!object(raw))return fail('Record value must be an object');
 if(byteSize(raw)>MAX_RECORD_BYTES)fail('Record is too large');
 const key=fields[collection];if(!ident(raw[key]))fail('Invalid record identifier');
 if(isOpsCollection(collection))return validateOps(collection,raw);
 let v:Value={};
 if(collection==='channels'){
  if(!channelIds.includes(raw.channelId))fail('Unknown channel');
  for(const k of ['youtubeId','instagramId','facebookPageId','xHandle','telegramHandle']) if(!str(raw[k]??'',160))fail('Invalid handle');
  v=pick(raw,[key,'youtubeId','instagramId','facebookPageId','xHandle','telegramHandle']);
  v.connection=raw.connection==='connected-n8n'?'connected-n8n':'not-connected'; // Self-reported preference; never authority.
 }else if(collection==='drafts'){
  if(!str(raw.title,250,1)||!str(raw.caption,20000,1)||!channelIds.includes(raw.channelId)||!platformIds.includes(raw.platform)||!day(raw.manualDate)||!clock(raw.manualTime)||!['review','scheduled','manual-due','posted'].includes(raw.status)||!imageIds.includes(raw.imageId))fail('Invalid draft fields');
  if(raw.platform==='x'&&raw.caption.length>280||raw.platform==='threads'&&raw.caption.length>500)fail('Platform caption limit exceeded');
  v=pick(raw,[key,'title','caption','channelId','platform','manualDate','manualTime','imageId','status','updatedAt']);
 }else if(collection==='projects'){
  if(!str(raw.title,100,1)||!['9:16','16:9','1:1'].includes(raw.ratio)||!Array.isArray(raw.scenes)||!raw.scenes.length||raw.scenes.length>8)fail('Invalid CODEO project');
  let total=0;
  const scenes=raw.scenes.map((s:any)=>{
   if(!object(s)||!str(s.heading,100,1)||!str(s.body,1000)||!finite(s.seconds,1,15)||!['violet','ocean','forest','amber'].includes(s.theme)||!['title','card','metric','image','code'].includes(s.layout)||!['still','zoom'].includes(s.motion)||s.caption!==undefined&&!str(s.caption,200)||s.imageId!==undefined&&!imageIds.includes(s.imageId))fail('Invalid CODEO scene');
   total+=s.seconds;return pick(s,['heading','body','seconds','theme','layout','motion','caption','imageId']);
  });if(total>60)fail('CODEO project exceeds 60 seconds');
  v={...pick(raw,[key,'title','ratio','updatedAt']),scenes};
 }else if(collection==='episodes'){
  if(!channelIds.includes(raw.channelId)||!day(raw.date)||!str(raw.title,500,1)||!str(raw.hook??'',2000)||!finite(raw.durationSec,1,14400)||!Array.isArray(raw.scenes)||raw.scenes.length>1500)fail('Invalid episode');
  v=pick(raw,[key,'channelId','date','dayOfYear','title','hook','thumbnailText','durationSec','publishTimeIST','caption','hashtags','tags','keywords','xPost','telegramPost','scenes','fingerprint','status','storyType','visualStyle','mode','language','teaserDurationSec','pipelineLane','manualPosted','bookmarked']);
  v.platforms=Object.fromEntries(['youtube','instagram','facebook','x','telegram','teaserShorts'].map(p=>[p,{status:'awaiting_api_connection'}])); // never accept fabricated provider success
  v.status=['qa_approved','ready_awaiting_api_connection','awaiting_api_connection'].includes(v.status)?v.status:'ready_awaiting_api_connection';
  if(v.pipelineLane&&!['review','scheduled','manual-due','posted'].includes(v.pipelineLane))delete v.pipelineLane;
  if(typeof v.manualPosted!=='boolean')delete v.manualPosted;
 }else{
  if(!str(raw.title,150,1)||!['MP4','WebM'].includes(raw.format)||!finite(raw.seconds,0.1,70)||!str(raw.date,80,1)||!ident(raw.projectId)||!['9:16','16:9','1:1'].includes(raw.ratio)||!finite(raw.bytes,1,64*1024*1024)||typeof raw.sha256!=='string'||!/^[a-f0-9]{64}$/.test(raw.sha256))fail('Invalid render receipt');
  v=pick(raw,[key,'title','format','seconds','date','projectId','ratio','sha256','bytes','width','height','mime','plannedSeconds','engine']);
  v.audio=false;v.verification='client-generated receipt, not a server or provider attestation';
 }
 return v;
}
export function parseRequest(raw:unknown){
 if(!object(raw)||!['records.list','records.create','records.replace','records.delete','records.execute','records.reject','records.list_operations'].includes(raw.action)||!object(raw.args))return fail('Invalid records request');
 const collection=collectionOf(raw.args.collection),action=String(raw.action);
 if(action==='records.execute'||action==='records.reject'){if(collection!=='ops_requests'||!ident(raw.args.id)||raw.args.confirm!==true)fail('Explicit proposal approval required');return {action,collection,id:String(raw.args.id),value:null};}
 if(action==='records.list_operations'){if(collection!=='ops_brands')fail('Invalid operations list');return {action,collection,id:'',value:null};}
 if(action==='records.list')return {action,collection,id:'',value:null};
 if(action==='records.delete'||action==='records.replace'){
  if(!ident(raw.args.id))fail('Invalid record ID');
 }
 const value=action==='records.delete'?null:validateValue(collection,raw.args.value);
 const id=action==='records.create'?String(value![fields[collection]]):String(raw.args.id);
 if(value&&value[fields[collection]]!==id)fail('Record identifier cannot change');
 return {action,collection,id,value};
}
