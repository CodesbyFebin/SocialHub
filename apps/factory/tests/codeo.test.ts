import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../server/app.ts';
import {parseRepository,normalizeRepository,repositoryProgram,storyboardSrt,githubJson,RepositoryError} from '../server/codeo.ts';
import {compileSceneMedia,sceneProgram} from '../server/code2video.ts';
import {command,render,hash} from '../server/media.ts';

test('public repo URL allowlist, source normalization and evidence-grounded planning',()=>{
 const valid=parseRepository('https://github.com/CodesbyFebin/SocialHub.git');
 assert.equal(valid.url,'https://github.com/CodesbyFebin/SocialHub');
 for(const u of ['http://github.com/a/b','https://github.com.evil.test/a/b','https://api.github.com/a/b','https://github.com@127.0.0.1/a/b','https://github.com/a/b/main','https://github.com/a/%2e%2e','https://github.com/a/..','https://github.com/a/b?x=y','https://github.com:443/a/b','https://github.com/a/b#x','file:///etc/passwd'])assert.throws(()=>parseRepository(u),u);
 // Pure transformation fixture only: no network transport substitution.
 const data={full_name:'CodesbyFebin/SocialHub',name:'SocialHub',description:'A repository description',private:false,default_branch:'main',stargazers_count:17,forks_count:2,open_issues_count:3,license:{spdx_id:'MIT'},topics:['video']};
 const snapshot=normalizeRepository(valid,data,{TypeScript:9000,CSS:1000},[{name:'src',type:'dir'},{name:'README.md',type:'file'}],1234);
 assert.equal(snapshot.stars,17);assert.equal(snapshot.languages[0].percent,90);assert.equal(snapshot.scannedAt,1234);
 assert.throws(()=>normalizeRepository(valid,{...data,private:true},{},[]));
 assert.throws(()=>normalizeRepository(valid,{...data,full_name:'other/repo'},{},[]));
 const p=repositoryProgram(snapshot,'landscape',60);
 assert.equal(p.scenes.length,6);assert.equal(p.scenes.reduce((sum,s)=>sum+s.seconds,0),60);
 assert.match(p.scenes[1].body,/Stars: 17/);assert.match(p.scenes[2].body,/TypeScript 90%/);assert.match(p.scenes[3].body,/src\//);
 assert.match(storyboardSrt(p),/00:00:50,000 --> 00:01:00,000/);
 assert.equal(sceneProgram.safeParse({...p,scenes:[{...p.scenes[0],motion:'exec'}]}).success,false);
});
test('real CODEO motion changes pixels, renders verified MP4 and contact sheet',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'codeo-motion-'));
 try{
  const p=sceneProgram.parse({title:'Actual CODEO motion',ratio:'square',scenes:[{heading:'Code excerpt',body:'const answer = 42;\nconsole.log(answer);',theme:'ocean',layout:'code',motion:'zoom',seconds:1.2}]});
  const path=join(dir,'scene.mp4'),id='6f885360-6e2c-40a3-8c5a-45018fe2aa69',info=await compileSceneMedia(p.scenes[0],p.ratio,path);
  assert.equal(info.kind,'video');assert.equal(info.width,720);assert.equal(info.height,720);assert.ok(info.duration>=1.2-0.03);
  const frames=await command('ffmpeg',['-v','error','-i',path,'-vf','select=eq(n\\,0)+eq(n\\,30)','-frames:v','2','-f','framemd5','-']);
  const sums=frames.split('\n').filter(x=>x.startsWith('0,')).map(x=>x.split(',').at(-1)?.trim());
  assert.equal(sums.length,2);assert.notEqual(sums[0],sums[1]);
  const out=join(dir,'out');
  const result=await render(out,{title:p.title,ratio:p.ratio,clips:[{assetId:id,start:0,duration:1.2}],captions:'',audio:false,narration:'',voice:'slt'},new Map([[id,{path,info}]]),()=>{});
  assert.equal(result.width,720);assert.equal(result.height,720);assert.equal(result.sha256,await hash(join(out,'video.mp4')));
  assert.ok(result.contactSheet.width>720&&result.contactSheet.height>480);
  assert.equal(result.contactSheet.sha256,await hash(join(out,'contact-sheet.jpg')));
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('CODEO project API: signed-in owner, strict inputs, revision, exports and restart durability',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'codeo-project-')),origin='http://localhost:3000',headers={origin,'x-factory-request':'1'};
 let app=await createApp({dataDir:dir,origin,production:false});
 try{
  const req=(method:string,url:string,payload?:unknown,h:Record<string,string>=headers)=>app.inject({method:method as any,url,payload:payload as any,headers:h});
  const register=async(email:string)=>{const r=await req('POST','/api/register',{email,password:'long-test-password'});assert.equal(r.statusCode,200,r.body);return {...headers,cookie:String(r.headers['set-cookie']).split(';')[0]}};
  const a=await register('a@example.test'),b=await register('b@example.test');
  assert.equal((await req('GET','/api/codeo/projects')).statusCode,401);
  assert.equal((await req('POST','/api/codeo/scan',{url:'https://github.com@127.0.0.1/a/b',duration:30,ratio:'vertical'},a)).statusCode,400);
  const program={title:'Private CODEO',ratio:'vertical',scenes:[{heading:'Example',body:'Text only',seconds:2,theme:'violet',motion:'still'}]};
  assert.equal((await req('POST','/api/codeo/projects',{program,source:{fake:true}},a)).statusCode,400);
  const result=await req('POST','/api/codeo/projects',{program},a);assert.equal(result.statusCode,201,result.body);const p=result.json();
  assert.equal(p.source,null);assert.equal(p.revision,0);assert.deepEqual((await req('GET','/api/codeo/projects',undefined,b)).json(),[]);
  assert.equal((await req('PUT','/api/codeo/projects/'+p.id,{revision:0,program},b)).statusCode,404);
  assert.equal((await req('GET','/api/codeo/projects/'+p.id+'/storyboard.srt',undefined,b)).statusCode,404);
  const changed={...program,title:'Updated private CODEO'};
  assert.equal((await req('PUT','/api/codeo/projects/'+p.id,{revision:0,program:changed},a)).json().revision,1);
  assert.equal((await req('PUT','/api/codeo/projects/'+p.id,{revision:0,program},a)).statusCode,409);
  const srt=await req('GET','/api/codeo/projects/'+p.id+'/storyboard.srt',undefined,a);assert.match(srt.body,/00:00:00,000 --> 00:00:02,000/);
  assert.equal((await req('GET','/api/codeo/projects/'+p.id+'/program.json',undefined,a)).json().program.title,changed.title);
  await app.close();app=await createApp({dataDir:dir,origin,production:false});
  assert.equal((await req('GET','/api/codeo/projects',undefined,a)).json()[0].revision,1);
  assert.equal((await req('DELETE','/api/codeo/projects/'+p.id,undefined,b)).statusCode,404);
  assert.equal((await req('DELETE','/api/codeo/projects/'+p.id,undefined,a)).statusCode,200);
  assert.deepEqual((await req('GET','/api/codeo/projects',undefined,a)).json(),[]);
 }finally{await app.close();await rm(dir,{recursive:true,force:true})}
});

test('GitHub client: token auth, 429/403 backoff with Retry-After, and honest external classification',async()=>{
 const ok=(body:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json',...headers}});
 const calls:{url:string;headers:Record<string,string>}[]=[];
 const seq=(responses:Response[])=>(async(url:unknown,init:any)=>{calls.push({url:String(url),headers:init.headers});const next=responses.shift();if(!next)throw new Error('unexpected extra request');return next;}) as unknown as typeof fetch;

 // 1) rate-limited once, then succeeds: the token is attached and Retry-After is honoured
 const waits:number[]=[];
 const data=await githubJson('/repos/a/b',{token:'t0ken',fetch:seq([ok({message:'slow down'},429,{'retry-after':'2'}),ok({id:1})]),sleep:async(ms:number)=>{waits.push(ms);}});
 assert.deepEqual(data,{id:1});
 assert.equal(calls.length,2);
 assert.equal(calls[0].url,'https://api.github.com/repos/a/b');
 assert.equal(calls[0].headers.authorization,'Bearer t0ken');
 assert.ok(waits[0]>=1900&&waits[0]<=2000,'Retry-After 2s is honoured, got '+waits[0]);

 // 2) quota exhausted: three attempts, then an EXTERNAL error that never echoes the token
 await assert.rejects(
  ()=>githubJson('/repos/a/b',{token:'t0ken',baseDelayMs:1,fetch:seq([ok({},429),ok({},429),ok({},429)]),sleep:async()=>{}}),
  (e:any)=>e instanceof RepositoryError&&e.status===429&&e.external===true&&/GITHUB_TOKEN/.test(e.message)&&!/t0ken/.test(e.message)
 );

 // 3) 403 with x-ratelimit-remaining:0 is a rate limit too (secondary limits)
 await assert.rejects(
  ()=>githubJson('/repos/a/b',{token:'',maxAttempts:2,fetch:seq([ok({},403,{'x-ratelimit-remaining':'0','x-ratelimit-reset':String(Math.floor(Date.now()/1000)+30)}),ok({},403,{'x-ratelimit-remaining':'0'})]),sleep:async()=>{}}),
  (e:any)=>e instanceof RepositoryError&&e.status===429&&e.external===true
 );

 // 4) no token configured: no Authorization header is sent
 calls.length=0;
 await githubJson('/repos/a/b',{token:'',fetch:seq([ok({id:2})])});
 assert.equal(calls[0].headers.authorization,undefined);

 // 5) 404 is a product-level answer, not an external outage
 await assert.rejects(
  ()=>githubJson('/repos/a/b',{token:'',fetch:seq([ok({message:'Not Found'},404)])}),
  (e:any)=>e instanceof RepositoryError&&e.status===404&&e.external===false
 );
});
