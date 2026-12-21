import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {openFactoryDb} from '../apps/factory/server/database.ts';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('unified DB migration preserves only authenticated shared identities, is idempotent and cascades',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'socialhub-migration-'));const owner=randomUUID(),orphan=randomUUID(),dbPath=join(dir,'socialhub.sqlite'),legacy=join(dir,'factory');
 try{
  await mkdir(legacy);const social=new DatabaseSync(dbPath);social.exec('CREATE TABLE users(id TEXT PRIMARY KEY)');social.prepare('INSERT INTO users VALUES(?)').run(owner);
  const old=openFactoryDb(legacy);for(const uid of [owner,orphan]){old.prepare('INSERT INTO users VALUES(?,?,?,?)').run(uid,uid+'@socialhub.invalid','!socialhub-sso',1);old.prepare('INSERT INTO drafts VALUES(?,?,?,?)').run(randomUUID(),uid,'{}',1);}old.close();
  let db=openFactoryDb(legacy,dbPath);assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get().n,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM drafts').get().n,1);db.close();
  db=openFactoryDb(legacy,dbPath);assert.equal(db.prepare('SELECT COUNT(*) n FROM drafts').get().n,1);social.exec('PRAGMA foreign_keys=ON');social.prepare('DELETE FROM users WHERE id=?').run(owner);assert.equal(db.prepare('SELECT COUNT(*) n FROM drafts').get().n,0);assert.throws(()=>db.prepare('INSERT INTO users VALUES(?,?,?,?)').run(orphan,'o@invalid','!socialhub-sso',1));db.close();social.close();
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('real automatic video pipeline, isolation, replay guard, and unconfigured provider boundaries',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'socialhub-automation-'));const port=38849,base='http://127.0.0.1:'+port,invite=randomBytes(24).toString('hex');
 const proc=spawn(process.execPath,['server.mjs'],{cwd:resolve('.'),env:{...process.env,PORT:String(port),NODE_ENV:'development',PUBLIC_ORIGIN:base,SOCIALHUB_DATA_DIR:dir,REGISTRATION_OPEN:'true',SOCIALHUB_REGISTRATION_KEY:invite,SARVAM_API_KEY:'',UPLOAD_POST_API_KEY:'',UPLOAD_POST_PROFILE:'',AUTOMATION_OWNER_ID:'',OPENAI_API_KEY:'',OLLAMA_ORIGIN:''},stdio:'inherit'});
 let cookie='';
 const q=async(path,body,method=body===undefined?'GET':'POST',c=cookie)=>fetch(base+path,{method,headers:{origin:base,'content-type':'application/json','x-socialhub-request':'1','x-factory-request':'1',...(c?{cookie:c}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 try{
  let ready=false;for(let i=0;i<100;i++){try{if((await q('/factory/api/health')).ok){ready=true;break}}catch{}await sleep(200)}assert(ready);
  const prefix='/factory/api/automation/';
  assert.equal((await q(prefix+'capabilities')).status,401);
  const register=async(name)=>{const r=await q('/api/auth/register',{name,email:name+'@example.test',invite,password:randomBytes(24).toString('hex')},'POST','');assert.equal(r.status,201,await r.clone().text());return r.headers.get('set-cookie').split(';')[0]};
  cookie=await register('automation');const other=await register('other');
  const cap=await(await q(prefix+'capabilities')).json();assert.equal(cap.unified,true);assert.equal(cap.sarvam,false);assert.equal(cap.publish,false);assert.equal(cap.renderer,true);
  const id=randomUUID(),program={title:'Automation verification',ratio:'vertical',scenes:[{heading:'Scene 1',body:'Verified native video rendering.',seconds:3,theme:'ocean',motion:'zoom'},{heading:'Scene 2',body:'Review before publishing.',seconds:3,theme:'violet',motion:'still'}]};
  const voice=cap.flite?{engine:'flite',text:'Real video test.',speaker:'slt'}:{engine:'silent'};
  const payload={id,program,voice,captions:'Real video automation'};
  assert.equal((await q(prefix+'render',{...payload,voice:{engine:'sarvam',text:'നമസ്കാരം',speaker:'shubh',consent:true}})).status,503);
  assert.equal((await q(prefix+'generate',{prompt:'Create an original story',provider:'openai',consent:true})).status,503);
  assert.equal((await q(prefix+'generate-plan',{prompt:'Create an original story',provider:'openai',language:'ml-IN',consent:true})).status,503);
  const r=await q(prefix+'render',payload);assert.equal(r.status,202,await r.clone().text());assert.equal((await q(prefix+'render',payload)).status,200);assert.equal((await q(prefix+'render',{...payload,captions:'different'})).status,409);
  assert.deepEqual(await(await q(prefix+'runs',undefined,'GET',other)).json(),[]);
  let job;for(let i=0;i<150;i++){job=(await(await q(prefix+'runs')).json())[0];if(['completed','failed'].includes(job.status))break;await sleep(400)}
  assert.equal(job.status,'completed',JSON.stringify(job));assert.equal(job.result.width,720);assert.equal(job.result.height,1280);assert.equal(job.result.audio,true);
  if(cap.flite)assert.equal(job.result.voiceover.engine,'libflite');
  const video=Buffer.from(await(await q('/factory/api/jobs/'+id+'/video.mp4')).arrayBuffer());assert.equal(createHash('sha256').update(video).digest('hex'),job.result.sha256);
  assert.equal((await q('/factory/api/jobs/'+id+'/video.mp4',undefined,'GET',other)).status,404);
  const publication={platform:'youtube',title:'Verification',description:'',madeForKids:false,syntheticMedia:false,confirm:true};
  assert.equal((await q(prefix+'publish/'+id,publication)).status,503);
  assert.equal((await q(prefix+'publish/'+id,{...publication,platform:'reddit'})).status,400);
  assert.equal((await q(prefix+'publish/'+id,{...publication,confirm:false})).status,400);
  assert.deepEqual(await(await q(prefix+'publications')).json(),[]);
  const db=new DatabaseSync(join(dir,'socialhub.sqlite'),{readOnly:true});assert.equal(db.prepare('SELECT COUNT(*) n FROM factory_automation_runs').get().n,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM factory_jobs').get().n,1);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);db.close();
  if(process.env.PROOF_DIR){await mkdir(process.env.PROOF_DIR,{recursive:true});const {writeFile}=await import('node:fs/promises');await writeFile(join(process.env.PROOF_DIR,'automation-proof.mp4'),video);await writeFile(join(process.env.PROOF_DIR,'automation-manifest.json'),JSON.stringify(job.result,null,2));}
  assert.equal((await q('/api/account',{confirm:'DELETE MY ACCOUNT'},'DELETE')).status,200);
  const after=new DatabaseSync(join(dir,'socialhub.sqlite'),{readOnly:true});assert.equal(after.prepare('SELECT COUNT(*) n FROM factory_jobs').get().n,0);after.close();
  await assert.rejects(readFile(join(dir,'factory','jobs',id,'video.mp4')),e=>e.code==='ENOENT');
 }finally{proc.kill();await new Promise(r=>proc.once('exit',r));await rm(dir,{recursive:true,force:true})}
});
