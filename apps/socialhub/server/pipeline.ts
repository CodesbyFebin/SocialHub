import type {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {FastifyInstance} from 'fastify';
import {persistSchema} from '../shared/schema.ts';
import type {Platform} from '../shared/schema.ts';
import type {Token} from './connectors.ts';
import {ProviderError} from './connectors.ts';

type Job={id:string;user_id:string;post_id:string;platform:Platform;caption:string;has_media:number;stage:string;mode:string|null;due_at:number|null;chat_id:string|null;bot_id:string|null;receipt:string|null;detail:string;created_at:number;updated_at:number;attempted_at:number|null};
type Bot={external_id:string;encrypted:string;paused:number};
const fail=(status:number,message:string):never=>{throw Object.assign(new Error(message),{statusCode:status});};
function parse<T>(schema:z.ZodType<T>,value:unknown):T{const r=schema.safeParse(value);if(!r.success)return fail(400,'Invalid pipeline request');return r.data;}
const jobId=z.string().uuid();
const approve=z.discriminatedUnion('mode',[
 z.object({mode:z.literal('manual'),dueAt:z.number().int(),confirm:z.literal(true)}).strict(),
 z.object({mode:z.literal('telegram'),dueAt:z.number().int(),chatId:z.string().regex(/^-?\d{1,20}$/),confirm:z.literal(true)}).strict()
]);
export function attachPipeline(app:FastifyInstance,db:DatabaseSync,opts:{userId:(req:unknown)=>string;decrypt:(encrypted:string,owner:string)=>Token;send:(token:Token,chat:string,text:string)=>Promise<{messageId:string;chatId:string}>;enabled:boolean;intervalMs?:number}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS pipeline_controls(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,paused INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS pipeline_jobs(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,post_id TEXT NOT NULL,platform TEXT NOT NULL,caption TEXT NOT NULL,has_media INTEGER NOT NULL,
 stage TEXT NOT NULL CHECK(stage IN ('review','scheduled','ready','sending','sent','blocked','uncertain','cancelled')),mode TEXT CHECK(mode IN ('manual','telegram')),due_at INTEGER,chat_id TEXT,bot_id TEXT,receipt TEXT,detail TEXT NOT NULL DEFAULT '',
 created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,attempted_at INTEGER,UNIQUE(user_id,post_id));
 CREATE INDEX IF NOT EXISTS pipeline_due ON pipeline_jobs(stage,due_at);
 CREATE INDEX IF NOT EXISTS pipeline_owner ON pipeline_jobs(user_id,created_at);
 `);
 const paused=(uid:string)=>!!(db.prepare('SELECT paused FROM pipeline_controls WHERE user_id=?').get(uid) as {paused:number}|undefined)?.paused;
 const bot=(uid:string)=>db.prepare("SELECT external_id,encrypted,paused FROM connections WHERE user_id=? AND provider='Telegram'").get(uid) as Bot|undefined;
 const event=(uid:string,kind:string,detail:string,platform?:Platform)=>db.prepare('INSERT INTO events VALUES(?,?,?,?,?,?)').run(randomUUID(),uid,'pipeline.'+kind,platform??null,detail,Date.now());
 const list=(uid:string)=>({paused:paused(uid),telegramEnabled:opts.enabled,jobs:db.prepare('SELECT id,post_id AS draftId,platform,caption,has_media AS hasMedia,stage,mode,due_at AS dueAt,chat_id AS chatId,receipt,detail,updated_at AS updatedAt FROM pipeline_jobs WHERE user_id=? ORDER BY created_at DESC LIMIT 250').all(uid)});
 const owned=(uid:string,id:string)=>{const j=db.prepare('SELECT * FROM pipeline_jobs WHERE id=? AND user_id=?').get(id,uid) as Job|undefined;if(!j)return fail(404,'Pipeline item not found');return j;};
 const transition=(j:Job,stage:string,detail:string,receipt:string|null=null)=>{
  db.exec('BEGIN IMMEDIATE');try{
   const result=db.prepare('UPDATE pipeline_jobs SET stage=?,detail=?,receipt=?,updated_at=? WHERE id=? AND user_id=? AND stage=?').run(stage,detail,receipt,Date.now(),j.id,j.user_id,j.stage);
   if(result.changes)event(j.user_id,stage,j.id+': '+detail,j.platform);
   db.exec('COMMIT');return !!result.changes;
  }catch(e){db.exec('ROLLBACK');throw e;}
 };
 app.get('/api/pipeline',async req=>list(opts.userId(req)));
 app.post('/api/pipeline',async(req,reply)=>{
  const uid=opts.userId(req);const {draftId}=parse(z.object({draftId:z.string().min(1).max(120)}).strict(),req.body);
  const existing=db.prepare('SELECT id FROM pipeline_jobs WHERE user_id=? AND post_id=?').get(uid,draftId);
  if(existing)return list(uid);
  const row=db.prepare('SELECT state FROM workspaces WHERE user_id=?').get(uid) as {state:string};
  const draft=persistSchema.parse(JSON.parse(row.state)).userPosts.find(p=>p.id===draftId);
  if(!draft)return fail(404,'Save a private draft before adding it to review');
  if(!draft.caption.trim()&&!draft.videoSrc&&!draft.image&&draft.gradient==null)return fail(400,'Draft is empty');
  const count=Number(db.prepare('SELECT count(*) AS n FROM pipeline_jobs WHERE user_id=?').get(uid)?.n);
  if(count>=250)return fail(409,'Pipeline history limit reached');
  const id=randomUUID(),now=Date.now();
  db.exec('BEGIN IMMEDIATE');try{
   db.prepare("INSERT INTO pipeline_jobs(id,user_id,post_id,platform,caption,has_media,stage,created_at,updated_at) VALUES(?,?,?,?,?,?,'review',?,?)").run(id,uid,draft.id,draft.platform,draft.caption,(draft.videoSrc||draft.image||draft.gradient!=null||draft.video)?1:0,now,now);
   event(uid,'review',id+': Snapshot saved for review',draft.platform);db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
  return reply.code(201).send(list(uid));
 });
 app.post('/api/pipeline/:id/approve',async req=>{
  const uid=opts.userId(req),j=owned(uid,parse(jobId,(req.params as {id:string}).id));
  const data=parse(approve,req.body),now=Date.now();
  if(j.stage!=='review')return fail(409,'Only items in review may be approved');
  if(data.dueAt<now||data.dueAt>now+90*86400000)return fail(400,'Choose a future date within 90 days');
  let botId:string|null=null,chatId:string|null=null;
  if(data.mode==='telegram'){
   if(!opts.enabled)return fail(503,'Scheduled Telegram delivery is disabled on this server');
   if(j.platform!=='Telegram'||j.has_media||!j.caption.trim()||j.caption.length>4096)return fail(400,'Automatic delivery supports Telegram text drafts only');
   const b=bot(uid);if(!b||b.paused)return fail(409,'Authorize and enable a Telegram bot first');
   if(paused(uid))return fail(409,'Pipeline is paused');
   botId=b.external_id;chatId=data.chatId;
  }
  db.exec('BEGIN IMMEDIATE');try{
   db.prepare("UPDATE pipeline_jobs SET stage='scheduled',mode=?,due_at=?,chat_id=?,bot_id=?,detail=?,updated_at=? WHERE id=? AND user_id=? AND stage='review'").run(data.mode,data.dueAt,chatId,botId,data.mode==='manual'?'Manual publishing reminder only':'Approved scheduled Telegram text',now,j.id,uid);
   event(uid,'scheduled',j.id+': '+data.mode+' approved',j.platform);db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
  return list(uid);
 });
 app.post('/api/pipeline/:id/cancel',async req=>{
  const uid=opts.userId(req),j=owned(uid,parse(jobId,(req.params as {id:string}).id));
  if(!['review','scheduled','ready','blocked'].includes(j.stage))return fail(409,'Delivery may already be in progress or confirmed; inspect its status');
  transition(j,'cancelled','Cancelled by owner');return list(uid);
 });
 app.patch('/api/pipeline/control',async req=>{
  const uid=opts.userId(req),data=parse(z.object({paused:z.boolean()}).strict(),req.body);
  db.exec('BEGIN IMMEDIATE');try{
   db.prepare('INSERT INTO pipeline_controls VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET paused=excluded.paused').run(uid,data.paused?1:0);
   event(uid,data.paused?'paused':'resumed','Scheduled delivery control changed');
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
  return list(uid);
 });
 // Single deployment worker. Atomic state claim prevents concurrent sends;
 // interrupted or ambiguous attempts are never retried automatically.
 let active:Promise<void>|null=null,timer:ReturnType<typeof setInterval>|undefined;
 async function tick(){
  const now=Date.now();
  for(const j of db.prepare("SELECT * FROM pipeline_jobs WHERE stage='sending' AND updated_at<? LIMIT 50").all(now-120000) as Job[])transition(j,'uncertain','Interrupted delivery; inspect the destination before any manual resend');
  const jobs=db.prepare("SELECT j.* FROM pipeline_jobs j LEFT JOIN pipeline_controls c ON c.user_id=j.user_id WHERE j.stage='scheduled' AND j.due_at<=? AND coalesce(c.paused,0)=0 ORDER BY j.due_at LIMIT 20").all(now) as Job[];
  for(const j of jobs){
   // A prior awaited delivery may have allowed cancellation/pause in this process.
   if(paused(j.user_id))continue;
   const current=db.prepare('SELECT stage FROM pipeline_jobs WHERE id=? AND user_id=?').get(j.id,j.user_id);
   if(current?.stage!=='scheduled')continue;
   if(j.mode==='manual'){transition(j,'ready','Due for manual posting; not published');continue;}
   if(!opts.enabled){transition(j,'blocked','Automatic delivery disabled on server');continue;}
   if(now-(j.due_at??0)>15*60000){transition(j,'blocked','Delivery window expired; review before re-creating');continue;}
   const b=bot(j.user_id);
   if(!b||b.paused||b.external_id!==j.bot_id){transition(j,'blocked','Approved bot disconnected, changed, or paused');continue;}
   const n=Number(db.prepare("SELECT count(*) AS n FROM pipeline_jobs WHERE user_id=? AND attempted_at>=?").get(j.user_id,now-86400000)?.n);
   if(n>=10){transition(j,'blocked','Scheduled delivery limit reached (10 attempts per 24 hours)');continue;}
   let token:Token;
   try{token=opts.decrypt(b.encrypted,j.user_id+':Telegram');}catch{transition(j,'blocked','Credential unavailable');continue;}
   db.exec('BEGIN IMMEDIATE');try{
    const changed=db.prepare("UPDATE pipeline_jobs SET stage='sending',attempted_at=?,updated_at=?,detail='Sending approved text' WHERE id=? AND user_id=? AND stage='scheduled' AND NOT EXISTS (SELECT 1 FROM pipeline_controls WHERE user_id=? AND paused=1)").run(Date.now(),Date.now(),j.id,j.user_id,j.user_id);
    if(changed.changes)event(j.user_id,'sending',j.id+': Delivery attempted',j.platform);
    db.exec('COMMIT');if(!changed.changes)continue;
   }catch(e){db.exec('ROLLBACK');throw e;}
   const claimed={...j,stage:'sending'};
   try{
    const receipt=await opts.send(token,j.chat_id!,j.caption);
    transition(claimed,'sent','Telegram acknowledged the message',JSON.stringify(receipt));
   }catch(e){
    // Explicit provider authentication/quota errors are blocked; other failures may
    // have delivered the message. Never fabricate success or retry ambiguity.
    const rejected=e instanceof ProviderError&&[400,403,429].includes(e.status);
    transition(claimed,rejected?'blocked':'uncertain',rejected?'Provider rejected delivery; check access or quota':'Delivery not confirmed; inspect the destination before resending');
   }
  }
 }
 app.addHook('onReady',async()=>{timer=setInterval(()=>{if(!active)active=tick().catch(()=>{app.log.error('Pipeline worker failed; no automatic retry of claimed deliveries');}).finally(()=>{active=null;});},opts.intervalMs??5000);timer.unref();});
 // preClose runs before existing onClose database shutdown.
 app.addHook('preClose',async()=>{if(timer)clearInterval(timer);await active;});
 return {list};
}
