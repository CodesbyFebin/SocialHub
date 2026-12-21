import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
test('shared hosting single listener, registration invite, same session, real rendering and draft schedule', async()=>{
 const dir=await mkdtemp(join(tmpdir(),'socialhub-shared-test-')); const port=38839, base='http://127.0.0.1:'+port, invite=randomBytes(24).toString('hex');
 const proc=spawn(process.execPath,['server.mjs'],{cwd:resolve('.'),env:{...process.env,PORT:String(port),NODE_ENV:'development',PUBLIC_ORIGIN:base,SOCIALHUB_DATA_DIR:dir,REGISTRATION_OPEN:'true',SOCIALHUB_REGISTRATION_KEY:invite},stdio:'inherit'});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const h={origin:base,'x-socialhub-request':'1','x-factory-request':'1','content-type':'application/json'};
 let cookie=''; const q=async(path,body,method=body?'POST':'GET')=>fetch(base+path,{method,headers:{...h,...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
 try{let ready=false;for(let i=0;i<100;i++){try{if((await q('/api/health')).ok&&(await q('/factory/api/health')).ok){ready=true;break}}catch{}await sleep(200)}assert(ready,'both backends not ready');assert.match(await(await q('/factory/')).text(),/\/factory\/assets\//);
 const payload={name:'Preview',email:'preview@example.test',password:randomBytes(24).toString('hex')};assert.equal((await q('/api/auth/register',payload)).status,403);const r=await q('/api/auth/register',{...payload,invite});assert.equal(r.status,201,await r.clone().text());cookie=r.headers.get('set-cookie').split(';')[0];
 assert.equal((await(await q('/factory/api/me')).json()).email,payload.email);
 const program={title:'Shared hosting proof',ratio:'vertical',scenes:[{heading:'Proof',body:'Actual FFmpeg render.',theme:'violet',layout:'code',motion:'zoom',seconds:2}]};
 const compiled=await q('/factory/api/code2video',program);assert.equal(compiled.status,201,await compiled.clone().text());const storyboard=await compiled.json();
 const submitted=await q('/factory/api/jobs',{...storyboard,captions:'Actual rendered video',audio:false});assert.equal(submitted.status,202,await submitted.clone().text());const id=(await submitted.json()).id;
 let job;for(let i=0;i<100;i++){job=(await(await q('/factory/api/jobs')).json()).find(x=>x.id===id);if(job?.status==='completed'||job?.status==='failed')break;await sleep(350)}assert.equal(job?.status,'completed',JSON.stringify(job));assert.equal(job.result.width,720);assert.equal(job.result.height,1280);
 const result=await q('/factory/api/jobs/'+id+'/socialhub-draft',{platform:'YouTube',caption:'Shared hosting proof',confirm:true});assert.equal(result.status,201,await result.clone().text());const state=await(await q('/api/state')).json();assert.equal(state.state.userPosts[0].caption,'Shared hosting proof');
 const review=await q('/api/pipeline',{draftId:state.state.userPosts[0].id});assert.equal(review.status,201,await review.clone().text());const pipelineId=(await review.json()).jobs[0].id;
 const approved=await q('/api/pipeline/'+pipelineId+'/approve',{mode:'manual',dueAt:Date.now()+250,confirm:true});assert.equal(approved.status,200,await approved.clone().text());
 let scheduled;for(let i=0;i<30;i++){scheduled=(await(await q('/api/pipeline')).json()).jobs.find(x=>x.id===pipelineId);if(scheduled.stage==='ready')break;await sleep(350)}assert.equal(scheduled.stage,'ready');assert.equal(scheduled.receipt,null);
 assert.equal((await q('/factory/api/generate',{prompt:'Generate a short description of this project',consent:true,provider:'openai'})).status,503);
 }finally{proc.kill();await new Promise(r=>proc.once('exit',r));await rm(dir,{recursive:true,force:true})}
});
