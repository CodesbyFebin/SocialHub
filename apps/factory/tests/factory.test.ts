import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createApp} from '../server/app.ts';import {analyze} from '../server/ai.ts';import {command,makeSrt,detect,probe,renderSchema} from '../server/media.ts';
const origin='http://localhost:3000',headers={origin,'x-factory-request':'1'};
test('NLP ranks source sentences and derives actual keywords',()=>{const s='Solar panels turn light into electricity. Solar panels work in sunlight. Batteries store electricity. Cats are playful.';const result=analyze(s,2);assert.equal(result.extracts.length,2);assert(result.extracts.every(x=>s.includes(x.text)));assert(result.keywords.includes('solar'));assert.deepEqual(result,analyze(s,2));assert.equal(result.engine,'local-tfidf-textrank')});
test('caption timings and limits are deterministic',()=>{assert.match(makeSrt('One two three four five six seven eight',4),/00:00:00,000 --> 00:00:02,000/);assert.throws(()=>makeSrt('word '.repeat(100),1));assert.equal(makeSrt('',2),'');assert.throws(()=>detect(Buffer.from('not valid media')));assert.equal(renderSchema.safeParse({title:'test',ratio:'vertical',clips:[{assetId:'bad',start:0,duration:1}]}).success,false)});
test('production requires HTTPS and invitation',async()=>{await assert.rejects(createApp({dataDir:'/unused',origin,production:true}),/Production requires/)});
test('real authentication, isolated media, render, verification, range delivery and persistence',async(t)=>{
  const dir=await mkdtemp(join(tmpdir(),'factory-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));const fixture=join(dir,'input.mp4'),image=join(dir,'still.png');
  await command('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=320x240:rate=30','-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','3','-c:v','libx264','-threads','1','-c:a','aac',fixture]);
  await command('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=blue:s=320x240','-frames:v','1','-threads','1',image]);
  let app=await createApp({dataDir:join(dir,'db'),origin,production:false});t.after(()=>app.close());
  assert.equal((await app.inject({url:'/api/health'})).statusCode,200);
  assert.equal((await app.inject({url:'/api/assets'})).statusCode,401);
  assert.equal((await app.inject({method:'POST',url:'/api/register',payload:{email:'a@example.com',password:'strong-password-123'}})).statusCode,403);
  async function signup(email:string){const res=await app.inject({method:'POST',url:'/api/register',headers,payload:{email,password:'strong-password-123'}});assert.equal(res.statusCode,200,res.body);assert.match(String(res.headers['set-cookie']),/HttpOnly/i);return {...headers,cookie:String(res.headers['set-cookie']).split(';')[0]}}
  const a=await signup('a@example.com'),b=await signup('b@example.com');
  assert.equal((await app.inject({method:'POST',url:'/api/login',headers,payload:{email:'a@example.com',password:'wrong-password-123'}})).statusCode,401);
  assert.equal((await app.inject({method:'POST',url:'/api/generate',headers:a,payload:{prompt:'Create an interesting story',consent:true}})).statusCode,503);
  async function upload(path:string,name:string){const res=await app.inject({method:'POST',url:'/api/assets',headers:{...a,'content-type':'application/octet-stream','x-filename':name},payload:await readFile(path)});assert.equal(res.statusCode,201,res.body);return res.json()}
  const video=await upload(fixture,'video.mp4'),still=await upload(image,'still.png');
  assert.equal(video.kind,'video');assert.equal(still.kind,'image');assert.equal((await app.inject({url:'/api/assets',headers:b})).json().length,0);
  const input={title:'Actual production pipeline test',ratio:'vertical',clips:[{assetId:video.id,start:0.2,duration:1.5},{assetId:still.id,start:0,duration:1.5}],captions:'Real media processing',audio:true,narration:'Hello.',voice:'slt'};
  const draft={title:'Private draft',channel:'Technology',date:'2026-12-21',script:'Hello.',brief:'',ratio:'vertical',clips:input.clips,caption:'Hello',audio:true,voiceover:true,voice:'slt'};
  const saved=await app.inject({method:'POST',url:'/api/drafts',headers:a,payload:draft});assert.equal(saved.statusCode,201,saved.body);assert.equal((await app.inject({url:'/api/drafts',headers:b})).json().length,0);
  assert.equal((await app.inject({method:'DELETE',url:'/api/assets/'+still.id,headers:a})).statusCode,409);
  assert.equal((await app.inject({method:'POST',url:'/api/jobs',headers:b,payload:input})).statusCode,404);
  const enqueue=await app.inject({method:'POST',url:'/api/jobs',headers:a,payload:input});assert.equal(enqueue.statusCode,202,enqueue.body);const id=enqueue.json().id;
  let job:any;for(let i=0;i<90;i++){const poll=await app.inject({url:'/api/jobs',headers:a});assert.equal(poll.statusCode,200,poll.body);job=poll.json().find((j:any)=>j.id===id);assert.ok(job,'Queued job missing');if(['completed','failed'].includes(job.status))break;await new Promise(r=>setTimeout(r,750))}
  assert.equal(job.status,'completed',JSON.stringify(job));assert.equal(job.result.width,720);assert.equal(job.result.height,1280);assert.match(job.result.sha256,/^[a-f0-9]{64}$/);assert.equal(job.progress,100);assert.equal(job.result.voiceover.engine,'libflite');
  const output=join(dir,'db','jobs',id,'video.mp4');assert.equal((await probe(output,{kind:'video',format:'mov'})).audio,true);
  assert.equal((await app.inject({url:'/api/jobs/'+id+'/video.mp4',headers:b})).statusCode,404);
  const range=await app.inject({url:'/api/jobs/'+id+'/video.mp4',headers:{...a,range:'bytes=0-31'}});assert.equal(range.statusCode,206);assert.equal(range.rawPayload.length,32);
  assert.equal((await app.inject({url:'/api/jobs/'+id+'/poster.jpg',headers:a})).statusCode,200);
  assert.equal((await app.inject({url:'/api/jobs/'+id+'/contact-sheet.jpg',headers:a})).statusCode,200);
  assert.equal((await app.inject({url:'/api/jobs/'+id+'/contact-sheet.jpg',headers:b})).statusCode,404);
  assert.equal((await app.inject({url:'/api/jobs/'+id+'/captions.srt',headers:a})).statusCode,200);
  assert.equal((await app.inject({url:'/api/jobs/'+id+'/manifest.json',headers:a})).json().sha256,job.result.sha256);
  await app.close();app=await createApp({dataDir:join(dir,'db'),origin,production:false});assert.equal((await app.inject({url:'/api/jobs',headers:a})).json()[0].status,'completed');
  assert.equal((await app.inject({method:'DELETE',url:'/api/jobs/'+id,headers:a})).statusCode,200);assert.equal((await app.inject({url:'/api/jobs',headers:a})).json().length,0);
  assert.equal((await app.inject({method:'POST',url:'/api/logout',headers:a})).statusCode,200);assert.equal((await app.inject({url:'/api/assets',headers:a})).statusCode,401);
});
test('real exports in landscape and square aspect ratios; silent source converted to AAC',async(t)=>{
  const dir=await mkdtemp(join(tmpdir(),'factory-ratios-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const inputPath=join(dir,'still.png');
  await command('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=green:s=320x240','-frames:v','1','-threads','1',inputPath]);
  const {render}=await import('../server/media.ts');const info=await probe(inputPath,{kind:'image',format:'png_pipe'});const id='3ec1fe70-3c3e-4a98-8883-dc294a3f7467';
  for(const [ratio,w,h] of [['landscape',1280,720],['square',720,720]] as const){
    const spec=renderSchema.parse({title:ratio,ratio,clips:[{assetId:id,start:0,duration:1}],audio:false});
    const result=await render(join(dir,ratio),spec,new Map([[id,{path:inputPath,info}]]),()=>{});
    assert.equal(result.width,w);assert.equal(result.height,h);assert.equal(result.audio,true);assert.equal(result.voiceover,null);
  }
});
