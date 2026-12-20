import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createApp as socialApp} from '../apps/socialhub/server/app.ts';
import {createApp as factoryApp} from '../apps/factory/server/app.ts';
test('one verified SocialHub session, separate account data, revoked access and mounted factory assets',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'socialhub-combined-'));
 const origin='http://localhost:3000';
 const social=await socialApp({env:{NODE_ENV:'development',PUBLIC_ORIGIN:origin,REGISTRATION_OPEN:'true'},dbPath:join(dir,'social.sqlite'),serveStatic:false});
 let factory;
 try{
 await social.listen({host:'127.0.0.1',port:0});
 const shared=social.server.address();factory=await factoryApp({dataDir:join(dir,'factory'),origin,production:false,socialhubOrigin:'http://127.0.0.1:'+shared.port,distDir:resolve('apps/factory/dist')});
 async function register(email){const r=await social.inject({method:'POST',url:'/api/auth/register',headers:{origin,'x-socialhub-request':'1'},payload:{email,name:'Integration test',password:'Not-a-real-secret-123'}});assert.equal(r.statusCode,201,r.body);return r.headers['set-cookie'].split(';')[0];}
 const a=await register('a@example.test'),b=await register('b@example.test');
 assert.equal((await factory.inject({url:'/api/me',headers:{cookie:a}})).json().email,'a@example.test');
 assert.equal((await factory.inject({url:'/api/me',headers:{cookie:b}})).json().email,'b@example.test');
 assert.equal((await factory.inject({url:'/api/me',headers:{cookie:'socialhub_session='+ 'a'.repeat(43)}})).statusCode,401);
 assert.equal((await factory.inject({method:'POST',url:'/api/login',headers:{origin,'x-factory-request':'1'}})).statusCode,403);
 const draft={title:'Integration draft',channel:'YouTube',date:'',script:'Private content',brief:'',ratio:'vertical',clips:[],caption:'',audio:true};
 assert.equal((await factory.inject({method:'POST',url:'/api/drafts',headers:{origin,'x-factory-request':'1',cookie:a},payload:draft})).statusCode,201);
 assert.equal((await factory.inject({url:'/api/drafts',headers:{cookie:b}})).json().length,0);
 assert.equal((await factory.inject({url:'/api/drafts',headers:{cookie:a}})).json().length,1);
 assert.match((await factory.inject({url:'/'})).body,/\/factory\/assets\//);
 const h={origin,'x-factory-request':'1',cookie:a};
 const invalid=await factory.inject({method:'POST',url:'/api/code2video',headers:h,payload:{title:'Bad',ratio:'vertical',scenes:[{heading:'x',body:'y',seconds:1,theme:'violet',shell:'arbitrary'}]}});assert.equal(invalid.statusCode,400);
 const program={title:'Unified CODEO video',ratio:'vertical',scenes:[{heading:'Proof over promises',body:'One account and real rendering.',seconds:1,theme:'violet',layout:'code',motion:'zoom'}]};
 const created=await factory.inject({method:'POST',url:'/api/codeo/projects',headers:h,payload:{program}});assert.equal(created.statusCode,201,created.body);
 assert.equal((await factory.inject({url:'/api/codeo/projects',headers:{cookie:b}})).json().length,0);
 const compilation=await factory.inject({method:'POST',url:'/api/code2video',headers:h,payload:created.json().program});
 assert.equal(compilation.statusCode,201,compilation.body);const c=compilation.json();
 const submitted=await factory.inject({method:'POST',url:'/api/jobs',headers:h,payload:{...c,captions:'',audio:false}});assert.equal(submitted.statusCode,202,submitted.body);
 const jid=submitted.json().id;let j;
 for(let i=0;i<60;i++){j=(await factory.inject({url:'/api/jobs',headers:{cookie:a}})).json().find(x=>x.id===jid);if(j?.status==='completed'||j?.status==='failed')break;await new Promise(r=>setTimeout(r,250));}
 assert.equal(j?.status,'completed',JSON.stringify(j));assert.equal(j.result.width,720);assert.equal(j.result.height,1280);
 assert.equal((await factory.inject({url:'/api/jobs/'+jid+'/video.mp4',headers:{cookie:b}})).statusCode,404);
 assert.equal((await factory.inject({url:'/api/jobs/'+jid+'/manifest.json',headers:{cookie:a}})).statusCode,200);
 assert.equal((await factory.inject({url:'/api/jobs/'+jid+'/contact-sheet.jpg',headers:{cookie:a}})).statusCode,200);
 assert.equal((await factory.inject({url:'/api/jobs/'+jid+'/contact-sheet.jpg',headers:{cookie:b}})).statusCode,404);
 const body={platform:'TikTok',caption:'Code2Video private draft',confirm:true};
 assert.equal((await factory.inject({method:'POST',url:'/api/jobs/'+jid+'/socialhub-draft',headers:{...h,cookie:b},payload:body})).statusCode,404);
 const handoff=await factory.inject({method:'POST',url:'/api/jobs/'+jid+'/socialhub-draft',headers:h,payload:body});assert.equal(handoff.statusCode,201,handoff.body);
 assert.equal(handoff.json().status,'private-draft');
 assert.equal((await factory.inject({method:'POST',url:'/api/jobs/'+jid+'/socialhub-draft',headers:h,payload:body})).json().alreadyImported,true);
 const workspace=(await social.inject({url:'/api/state',headers:{cookie:a}})).json();assert.equal(workspace.state.userPosts.length,1);assert.equal(workspace.state.userPosts[0].caption,body.caption);
 assert.equal((await social.inject({url:'/api/media/'+handoff.json().mediaId,headers:{cookie:b}})).statusCode,404);
 assert.equal((await social.inject({url:'/api/media/'+handoff.json().mediaId,headers:{cookie:a}})).headers['content-type'],'video/mp4');

 assert.equal((await factory.inject({method:'POST',url:'/api/generate',headers:h,payload:{prompt:'Create a short script about forests',consent:true,provider:'ollama'}})).statusCode,503);

 assert.equal((await social.inject({method:'POST',url:'/api/auth/logout',headers:{origin,'x-socialhub-request':'1',cookie:a}})).statusCode,200);
 assert.equal((await factory.inject({url:'/api/me',headers:{cookie:a}})).statusCode,401);
 }finally{await factory?.close();await social.close();await rm(dir,{recursive:true,force:true});}
});
