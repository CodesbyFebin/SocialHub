import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp,validMedia} from '../server/app.ts';
import {initialState} from '../shared/schema.ts';
import {vault,passwordHash,verifyPassword} from '../server/security.ts';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {connectorService} from '../server/connectors.ts';
const origin='http://localhost:3000';
const env={PUBLIC_ORIGIN:origin,REGISTRATION_OPEN:'true'};
const headers={'origin':origin,'x-socialhub-request':'1'};
const auth=(s:string)=>({...headers,cookie:s});
let index=0;
async function register(app:any,name='Owner'){
 const email='user'+(++index)+'@example.test';
 const r=await app.inject({method:'POST',url:'/api/auth/register',headers,payload:{email,name,password:'very-long-test-password'}});
 assert.equal(r.statusCode,201,r.body);return {cookie:r.headers['set-cookie'].split(';')[0],email};
}
test('authentication, tenant isolation, state revisions and deletion',async()=>{
 const app=await createApp({dbPath:':memory:',env,serveStatic:false});
 try{
 assert.equal((await app.inject('/api/health')).json().ok,true);
 assert.equal((await app.inject('/api/state')).statusCode,401);
 const a=await register(app),b=await register(app,'Second');
 const state=(await app.inject({url:'/api/state',headers:auth(a.cookie)})).json();
 assert.equal(state.state.userPosts.length,0);assert.equal(state.state.profile.name,'Owner');
 state.state.profile.bio='private';
 assert.equal((await app.inject({method:'PUT',url:'/api/state',headers:auth(a.cookie),payload:{revision:0,state:state.state}})).statusCode,200);
 assert.equal((await app.inject({method:'PUT',url:'/api/state',headers:auth(a.cookie),payload:{revision:0,state:state.state}})).statusCode,409);
 assert.equal((await app.inject({url:'/api/state',headers:auth(b.cookie)})).json().state.profile.bio,'');
 assert.equal((await app.inject({method:'PUT',url:'/api/state',headers:auth(a.cookie),payload:{revision:1,state:{...state.state,liked:null}}})).statusCode,400);
 assert.equal((await app.inject({method:'POST',url:'/api/auth/logout',headers:{cookie:a.cookie,origin:'https://evil.test','x-socialhub-request':'1'}})).statusCode,403);
 assert.equal((await app.inject({method:'POST',url:'/api/auth/login',headers,payload:{email:a.email,password:'incorrect-password'}})).statusCode,401);
 assert.equal((await app.inject({method:'POST',url:'/api/auth/login',headers,payload:{email:a.email,password:'very-long-test-password'}})).statusCode,200);
 assert.equal((await app.inject({method:'DELETE',url:'/api/account',headers:auth(a.cookie),payload:{confirm:'DELETE MY ACCOUNT'}})).statusCode,200);
 assert.equal((await app.inject({url:'/api/state',headers:auth(a.cookie)})).statusCode,401);
 assert.equal((await app.inject({url:'/api/state',headers:auth(b.cookie)})).statusCode,200);
 }finally{await app.close()}
});
test('SQLite persists account and workspace over server restart',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'socialhub-'));let app=await createApp({dbPath:join(dir,'state.db'),env,serveStatic:false});
 try{const a=await register(app);const st=(await app.inject({url:'/api/state',headers:auth(a.cookie)})).json();st.state.profile.bio='persisted';
 assert.equal((await app.inject({method:'PUT',url:'/api/state',headers:auth(a.cookie),payload:{revision:0,state:st.state}})).statusCode,200);
 await app.close();app=await createApp({dbPath:join(dir,'state.db'),env,serveStatic:false});
 assert.equal((await app.inject({url:'/api/state',headers:auth(a.cookie)})).json().state.profile.bio,'persisted');
 }finally{await app.close();rmSync(dir,{recursive:true,force:true})}
});
test('media signature, private ownership and range reads',async()=>{
 const app=await createApp({dbPath:':memory:',env,serveStatic:false});
 try{
 const a=await register(app),b=await register(app);
 const bytes=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(32)]);
 assert.equal(validMedia('image/png',bytes),true);
 const bad=await app.inject({method:'POST',url:'/api/media',headers:auth(a.cookie),payload:{mime:'image/png',data:Buffer.alloc(32).toString('base64')}});
 assert.equal(bad.statusCode,400);
 const good=await app.inject({method:'POST',url:'/api/media',headers:auth(a.cookie),payload:{mime:'image/png',data:bytes.toString('base64')}});
 assert.equal(good.statusCode,201,good.body);const id=good.json().id;
 assert.equal((await app.inject({url:'/api/media/'+id,headers:auth(b.cookie)})).statusCode,404);
 const r=await app.inject({url:'/api/media/'+id,headers:{...auth(a.cookie),range:'bytes=0-7'}});assert.equal(r.statusCode,206);assert.equal(r.rawPayload.length,8);
 const state=(await app.inject({url:'/api/state',headers:auth(b.cookie)})).json().state;state.profile.cover=id;
 assert.equal((await app.inject({method:'PUT',url:'/api/state',headers:auth(b.cookie),payload:{revision:0,state}})).statusCode,400);
 }finally{await app.close()}
});
test('connector verification never trusts email or client handles; disconnected operations fail closed',async()=>{
 const app=await createApp({dbPath:':memory:',env,serveStatic:false});
 try{
 const a=await register(app);
 const result=await app.inject({url:'/api/connections',headers:auth(a.cookie)});assert.equal(result.statusCode,200);assert.equal(result.json().length,12);assert.ok(result.json().every(c=>c.connection===null));
 assert.equal((await app.inject({method:'POST',url:'/api/connections/Telegram/send',headers:auth(a.cookie),payload:{chatId:'123',text:'hi',confirm:true}})).statusCode,409);
 assert.equal((await app.inject({method:'POST',url:'/api/connections/Facebook/token',headers:auth(a.cookie),payload:{token:'invalid-but-long-test-token'}})).statusCode,503);
 assert.equal((await app.inject({method:'POST',url:'/api/oauth/google/start',headers:auth(a.cookie),payload:{purpose:'youtube'}})).statusCode,503);
 }finally{await app.close()}
});
test('official connector contract: injected test transport only, acknowledgement and encrypted credential isolation',async()=>{
 let sent=0;
 const testFetch:typeof fetch=async(input,init)=>{
  const url=String(input);
  assert.ok(url.startsWith('https://api.telegram.org/bot'));assert.equal(init?.method,'POST');
  if(url.endsWith('/getMe'))return Response.json({ok:true,result:{id:42,username:'test_bot'}});
  if(url.endsWith('/sendMessage')){sent++;return Response.json({ok:true,result:{message_id:8,chat:{id:123}}});}
  throw Error('Unexpected URL');
 };
 const app=await createApp({dbPath:':memory:',env,serveStatic:false,fetcher:testFetch});
 try{
 const a=await register(app),b=await register(app);
 const token='123456:abcdefghijklmnopqrstuvwxyzABCDE123456789';
 const c=await app.inject({method:'POST',url:'/api/connections/Telegram/token',headers:auth(a.cookie),payload:{token}});
 assert.equal(c.statusCode,200,c.body);assert.ok(!c.body.includes(token));
 assert.equal(c.json().find(i=>i.provider==='Telegram').connection.label,'@test_bot');
 assert.equal((await app.inject({url:'/api/connections',headers:auth(b.cookie)})).json().find(i=>i.provider==='Telegram').connection,null);
 assert.equal((await app.inject({method:'POST',url:'/api/connections/Telegram/send',headers:auth(a.cookie),payload:{chatId:'123',text:'hi',confirm:false}})).statusCode,400);
 const send=await app.inject({method:'POST',url:'/api/connections/Telegram/send',headers:auth(a.cookie),payload:{chatId:'123',text:'hi',confirm:true}});assert.equal(send.statusCode,200,send.body);assert.equal(send.json().messageId,'8');assert.equal(sent,1);
 await app.inject({method:'PATCH',url:'/api/connections/Telegram',headers:auth(a.cookie),payload:{paused:true}});
 assert.equal((await app.inject({method:'POST',url:'/api/connections/Telegram/send',headers:auth(a.cookie),payload:{chatId:'123',text:'hi',confirm:true}})).statusCode,409);
 await app.inject({method:'DELETE',url:'/api/connections/Telegram',headers:auth(a.cookie)});
 assert.equal((await app.inject({url:'/api/connections',headers:auth(a.cookie)})).json().find(i=>i.provider==='Telegram').connection,null);
 }finally{await app.close()}
});
test('passwords and encrypted tokens: salted, authenticated, owner-bound',async()=>{
 const p=await passwordHash('long password example');assert.ok(!p.includes('long password'));assert.equal(await verifyPassword('long password example',p),true);assert.equal(await verifyPassword('wrong',p),false);
 const v=vault(randomBytes(32));const x=v.encrypt({access:'secret'},'owner-a:Telegram');assert.ok(!x.includes('secret'));assert.deepEqual(v.decrypt(x,'owner-a:Telegram'),{access:'secret'});assert.throws(()=>v.decrypt(x,'owner-b:Telegram'));
});
test('OAuth start uses PKCE, state, redirect and read-only scope',()=>{
 const c=connectorService({GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test'});
 const u=new URL(c.authorize('https://example.com','random-state','challenge',false));assert.equal(u.hostname,'accounts.google.com');assert.equal(u.searchParams.get('code_challenge_method'),'S256');assert.equal(u.searchParams.get('state'),'random-state');assert.equal(u.searchParams.get('scope'),'https://www.googleapis.com/auth/youtube.readonly');assert.equal(u.searchParams.get('redirect_uri'),'https://example.com/api/oauth/google/callback');assert.ok(!u.toString().includes('client_secret'));
});
test('production fails closed without vault or HTTPS origin',async()=>{
 await assert.rejects(createApp({env:{NODE_ENV:'production',PUBLIC_ORIGIN:'http://not-https.test'},dbPath:':memory:'}),/HTTPS/);
 await assert.rejects(createApp({env:{NODE_ENV:'production',PUBLIC_ORIGIN:'https://example.test'},dbPath:':memory:'}),/TOKEN_VAULT_KEY/);
});
test('X OAuth verifies callback owner and state, acknowledges identity, rejects replay',async()=>{
 const xenv={...env,X_CLIENT_ID:'example-client',X_CLIENT_SECRET:'example-secret'};
 const fetcher:typeof fetch=async(input,init)=>{
  const url=String(input);
  if(url==='https://api.x.com/2/oauth2/token'){
   const body=new URLSearchParams(String(init?.body));assert.equal(body.get('grant_type'),'authorization_code');assert.ok((body.get('code_verifier')||'').length>=43);
   assert.equal(body.get('code'),'authorized-code');
   return Response.json({access_token:'test-access-token',refresh_token:'test-refresh-token',expires_in:7200,scope:'tweet.read users.read offline.access'});
  }
  if(url==='https://api.x.com/2/users/me'){assert.equal((init?.headers as any).Authorization,'Bearer test-access-token');return Response.json({data:{id:'42',username:'test_user'}})}
  throw Error('Unexpected endpoint');
 };
 const app=await createApp({dbPath:':memory:',env:xenv,serveStatic:false,fetcher});
 try{
  const a=await register(app),b=await register(app);
  const r=await app.inject({method:'POST',url:'/api/oauth/x/start',headers:auth(a.cookie),payload:{}});
  assert.equal(r.statusCode,200,r.body);
  const u=new URL(r.json().url);assert.equal(u.hostname,'x.com');assert.equal(u.searchParams.get('code_challenge_method'),'S256');
  const state=u.searchParams.get('state');const ck=String(r.headers['set-cookie']).split(';')[0];
  const callback='/api/oauth/x/callback?code=authorized-code&state='+state;
  const invalid=await app.inject({url:callback,headers:{cookie:b.cookie+'; '+ck}});assert.equal(invalid.headers.location,'/?oauth=failed');
  const good=await app.inject({url:callback,headers:{cookie:a.cookie+'; '+ck}});assert.equal(good.headers.location,'/?oauth=success');
  const replay=await app.inject({url:callback,headers:{cookie:a.cookie+'; '+ck}});assert.equal(replay.headers.location,'/?oauth=failed');
  const conns=(await app.inject({url:'/api/connections',headers:auth(a.cookie)})).json();
  assert.equal(conns.find(c=>c.provider==='Twitter').connection.label,'@test_user');
  assert.ok(!JSON.stringify(conns).includes('test-access-token'));
 }finally{await app.close()}
});
test('Google verified identity creates private account; YouTube requires separate consent',async()=>{
 const genv={...env,GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-client-secret'};
 const testFetch:typeof fetch=async(input,init)=>{
  const url=String(input);
  if(url==='https://oauth2.googleapis.com/token'){const p=new URLSearchParams(String(init?.body));assert.equal(p.get('grant_type'),'authorization_code');assert.ok(p.get('code_verifier'));return Response.json({access_token:'provider-access',refresh_token:'provider-refresh',expires_in:3600});}
  if(url==='https://openidconnect.googleapis.com/v1/userinfo')return Response.json({sub:'google-sub-test',email:'google-test@example.test',email_verified:true,name:'Google Test'});
  if(url.startsWith('https://youtube.googleapis.com/youtube/v3/channels?'))return Response.json({items:[{id:'channel-id',snippet:{title:'Test Channel'}}]});
  throw Error('Unexpected URL');
 };
 const app=await createApp({dbPath:':memory:',env:genv,serveStatic:false,fetcher:testFetch});
 try{
 const start=await app.inject({method:'POST',url:'/api/oauth/google/start',headers,payload:{purpose:'login'}});
 assert.equal(start.statusCode,200);const state=new URL(start.json().url).searchParams.get('state');
 const nonce=String(start.headers['set-cookie']).split(';')[0];
 const r=await app.inject({url:'/api/oauth/google/callback?code=auth-code&state='+state,headers:{cookie:nonce}});
 assert.equal(r.headers.location,'/?oauth=success');
 const session=(r.headers['set-cookie'] as string[]).find(v=>v.startsWith('socialhub_session='))!.split(';')[0];
 assert.equal((await app.inject({url:'/api/auth/me',headers:auth(session)})).json().email,'google-test@example.test');
 const initial=(await app.inject({url:'/api/connections',headers:auth(session)})).json();assert.ok(initial.every(c=>!c.connection));
 const link=await app.inject({method:'POST',url:'/api/oauth/google/start',headers:auth(session),payload:{purpose:'youtube'}});
 const linkState=new URL(link.json().url).searchParams.get('state');const linkNonce=String(link.headers['set-cookie']).split(';')[0];
 const callback=await app.inject({url:'/api/oauth/google/callback?code=channel-consent&state='+linkState,headers:{cookie:session+'; '+linkNonce}});
 assert.equal(callback.headers.location,'/?oauth=success');
 const connections=(await app.inject({url:'/api/connections',headers:auth(session)})).json();
 assert.equal(connections.find(c=>c.provider==='YouTube').connection.label,'Test Channel');assert.equal(connections.filter(c=>c.connection).length,1);
 }finally{await app.close()}
});

test('12-platform catalog refuses unimplemented connectors; scheduler isolates tenants and preserves approved snapshots',async()=>{
 let sent:{chat_id:string,text:string}[]=[];
 const testFetch:typeof fetch=async(input,init)=>{
  const url=String(input);
  if(url.endsWith('/getMe'))return Response.json({ok:true,result:{id:99,username:'scheduler_bot'}});
  if(url.endsWith('/sendMessage')){
   const body=JSON.parse(String(init?.body));sent.push(body);
   if(body.text==='ambiguous')throw Error('network interrupted');
   return Response.json({ok:true,result:{message_id:777,chat:{id:123}}});
  }
  throw Error('Unexpected URL');
 };
 const app=await createApp({dbPath:':memory:',env:{...env,TELEGRAM_SCHEDULER_ENABLED:'true'},serveStatic:false,fetcher:testFetch,pipelineIntervalMs:20});
 try{
  const a=await register(app),b=await register(app);
  const h=auth(a.cookie),bh=auth(b.cookie);
  const req=(method:string,url:string,payload?:unknown,headers:Record<string,string>=h)=>app.inject({method:method as any,url,headers,payload:payload as any});
  assert.equal((await req('GET','/api/pipeline',undefined,headers)).statusCode,401);
  const c=(await req('GET','/api/connections')).json();
  assert.equal(c.length,12);assert.equal(c.filter((i:any)=>i.mode==='planned'&&!i.configured&&!i.connection).length,7);
  assert.equal((await req('POST','/api/connections/TikTok/token',{token:'not-a-real-platform-token'})).statusCode,501);
  const s=(await req('GET','/api/state')).json();
  const draft=(id:string,platform:string,caption:string)=>({id,platform,caption,author:'Owner',handle:'owner',time:'now',category:'Creator',likes:0,shares:0,views:'0',comments:[],mine:true});
  s.state.userPosts=[draft('local-tg','Telegram','approved text'),draft('local-tt','TikTok','manual plan'),draft('local-uncertain','Telegram','ambiguous'),draft('local-cancel','Telegram','cancel me')];
  assert.equal((await req('PUT','/api/state',{revision:s.revision,state:s.state})).statusCode,200);
  const created=await req('POST','/api/pipeline',{draftId:'local-tg'});assert.equal(created.statusCode,201,created.body);const tg=created.json().jobs[0].id;
  assert.equal((await req('POST','/api/pipeline',{draftId:'local-tg'})).json().jobs.length,1);
  assert.equal((await req('POST','/api/pipeline',{draftId:'local-tg'},bh)).statusCode,404);
  assert.equal((await req('POST','/api/pipeline/'+tg+'/cancel',{},bh)).statusCode,404);
  assert.equal((await req('GET','/api/pipeline',undefined,bh)).json().jobs.length,0);
  const token='123456:abcdefghijklmnopqrstuvwxyzABCDE123456789';
  assert.equal((await req('POST','/api/connections/Telegram/token',{token})).statusCode,200);
  assert.equal((await req('POST','/api/pipeline/'+tg+'/approve',{mode:'telegram',dueAt:Date.now()+10000,chatId:'123',confirm:false})).statusCode,400);
  assert.equal((await req('PATCH','/api/pipeline/control',{paused:true})).statusCode,200);
  assert.equal((await req('POST','/api/pipeline/'+tg+'/approve',{mode:'telegram',dueAt:Date.now()+10000,chatId:'123',confirm:true})).statusCode,409);
  await req('PATCH','/api/pipeline/control',{paused:false});
  const approve=(id:string,mode:string,delay=250)=>req('POST','/api/pipeline/'+id+'/approve',{mode,dueAt:Date.now()+delay,confirm:true,...(mode==='telegram'?{chatId:'123'}:{})});
  const create=async(draftId:string)=>{const r=await req('POST','/api/pipeline',{draftId});assert.equal(r.statusCode,201,r.body);return r.json().jobs.find((j:any)=>j.draftId===draftId).id;};
  const manual=await create('local-tt'),uncertain=await create('local-uncertain'),cancel=await create('local-cancel');
  assert.equal((await approve(manual,'telegram')).statusCode,400);
  assert.equal((await approve(manual,'manual')).statusCode,200);
  assert.equal((await approve(tg,'telegram')).statusCode,200);
  assert.equal((await approve(tg,'telegram')).statusCode,409);
  assert.equal((await approve(uncertain,'telegram')).statusCode,200);
  assert.equal((await approve(cancel,'telegram')).statusCode,200);
  assert.equal((await req('POST','/api/pipeline/'+cancel+'/cancel',{})).statusCode,200);
  s.state.userPosts[0].caption='changed after review';
  assert.equal((await req('PUT','/api/state',{revision:s.revision+1,state:s.state})).statusCode,200);
  await req('PATCH','/api/pipeline/control',{paused:true});
  await new Promise(r=>setTimeout(r,400));assert.equal(sent.length,0);
  await req('PATCH','/api/pipeline/control',{paused:false});
  let jobs:any[]=[];
  for(let i=0;i<100;i++){jobs=(await req('GET','/api/pipeline')).json().jobs;if(jobs.some(j=>j.stage==='uncertain')&&jobs.some(j=>j.stage==='sent')&&jobs.some(j=>j.stage==='ready'))break;await new Promise(r=>setTimeout(r,25));}
  assert.equal(jobs.find(j=>j.id===manual).stage,'ready');assert.equal(jobs.find(j=>j.id===tg).stage,'sent');assert.equal(jobs.find(j=>j.id===uncertain).stage,'uncertain');
  assert.equal(jobs.find(j=>j.id===cancel).stage,'cancelled');
  assert.equal(JSON.parse(jobs.find(j=>j.id===tg).receipt).messageId,'777');
  assert.equal(sent.length,2);assert.ok(sent.some(r=>r.text==='approved text'&&r.chat_id==='123'));assert.ok(!sent.some(r=>r.text==='changed after review'));
  await new Promise(r=>setTimeout(r,80));assert.equal(sent.length,2);
  const exported=(await req('GET','/api/export')).json();assert.equal(exported.pipeline.jobs.length,4);assert.ok(!JSON.stringify(exported).includes(token));assert.ok(exported.events.some((e:any)=>e.kind==='pipeline.sent'));
 }finally{await app.close()}
});

test('offline SQLite backup restores private queue, controls and encrypted credentials; interrupted sends never retry',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'socialhub-restore-')),src=join(dir,'source.sqlite'),backup=join(dir,'backup.sqlite');
 const {DatabaseSync}=await import('node:sqlite');
 const key=randomBytes(32);let requests=0;
 const fetcher:typeof fetch=async input=>{if(String(input).endsWith('/getMe'))return Response.json({ok:true,result:{id:42,username:'restore_bot'}});requests++;throw Error('Unexpected external send')};
 let app=await createApp({dbPath:src,env,serveStatic:false,key,fetcher});
 try{
  const a=await register(app),h=auth(a.cookie);
  const s=(await app.inject({url:'/api/state',headers:h})).json();
  s.state.userPosts.push({id:'backup-draft',author:'Owner',handle:'owner',platform:'Telegram',time:'now',caption:'Backup content',category:'Creator',likes:0,shares:0,views:'0',comments:[],mine:true});
  assert.equal((await app.inject({method:'PUT',url:'/api/state',headers:h,payload:s})).statusCode,400); // strict wrapper refuses updatedAt
  assert.equal((await app.inject({method:'PUT',url:'/api/state',headers:h,payload:{revision:s.revision,state:s.state}})).statusCode,200);
  const token='123456:abcdefghijklmnopqrstuvwxyzABCDE123456789';
  assert.equal((await app.inject({method:'POST',url:'/api/connections/Telegram/token',headers:h,payload:{token}})).statusCode,200);
  assert.equal((await app.inject({method:'POST',url:'/api/pipeline',headers:h,payload:{draftId:'backup-draft'}})).statusCode,201);
  assert.equal((await app.inject({method:'PATCH',url:'/api/pipeline/control',headers:h,payload:{paused:true}})).statusCode,200);
  await app.close();
  const source=new DatabaseSync(src);
  const row=source.prepare('SELECT encrypted FROM connections').get() as {encrypted:string};assert.ok(!row.encrypted.includes(token));
  // Simulate process loss after a durable claim; don't simulate a provider success.
  source.prepare("UPDATE pipeline_jobs SET stage='sending',attempted_at=?,updated_at=?").run(Date.now()-180000,Date.now()-180000);
  source.prepare('VACUUM INTO ?').run(backup);source.close();
  const verify=new DatabaseSync(backup);assert.equal(verify.prepare('PRAGMA integrity_check').get()?.integrity_check,'ok');verify.close();
  app=await createApp({dbPath:backup,env:{...env,TELEGRAM_SCHEDULER_ENABLED:'true'},serveStatic:false,key,fetcher,pipelineIntervalMs:20});
  let restored:any;
  for(let i=0;i<40;i++){restored=(await app.inject({url:'/api/pipeline',headers:h})).json();if(restored.jobs[0].stage==='uncertain')break;await new Promise(r=>setTimeout(r,25))}
  assert.equal(restored.paused,true);assert.equal(restored.jobs[0].caption,'Backup content');assert.equal(restored.jobs[0].stage,'uncertain');assert.equal(requests,0);
  assert.equal((await app.inject({method:'POST',url:'/api/connections/Telegram/check',headers:h})).statusCode,200);
  assert.equal(requests,0);
 }finally{await app.close();rmSync(dir,{recursive:true,force:true})}
});
