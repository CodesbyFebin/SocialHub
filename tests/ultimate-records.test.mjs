import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../apps/socialhub/server/app.ts';
import {parseRequest,validateValue} from '../apps/socialhub/shared/ultimate-records.ts';
import {randomBytes} from 'node:crypto';
const draft={draftId:'draft-proof',title:'Real draft',caption:'Private text',channelId:'kids-story',platform:'instagram',manualDate:'2026-12-21',manualTime:'07:30',imageId:'kids-appu',status:'review'};
const project={projectId:'scene-proof',title:'Real scene',ratio:'9:16',scenes:[{heading:'Proof',body:'Native video',seconds:2,theme:'violet',layout:'code',motion:'zoom'}]};
test('record validation rejects bad platform, data, ids, dates and fabricated publishing',()=>{
 assert.throws(()=>validateValue('drafts',{...draft,platform:'wrong'}));
 assert.throws(()=>validateValue('drafts',{...draft,manualDate:'2026-02-30'}));
 assert.throws(()=>validateValue('drafts',{...draft,platform:'x',caption:'x'.repeat(281)}));
 assert.throws(()=>validateValue('projects',{...project,scenes:[{...project.scenes[0],seconds:999}]}));
 assert.throws(()=>parseRequest({action:'records.list',args:{collection:'users'}}));
 assert.throws(()=>parseRequest({action:'records.replace',args:{collection:'drafts',id:'different',value:draft}}));
 const episode=validateValue('episodes',{episodeId:'proof',channelId:'kids-story',date:'2026-12-21',title:'Story',durationSec:40,scenes:[],platforms:{youtube:{status:'published',id:'fake'}}});
 assert.equal(episode.platforms.youtube.status,'awaiting_api_connection');
 assert.equal(episode.platforms.youtube.id,undefined);
 assert.equal(validateValue('drafts',{...draft,token:'secret'}).token,undefined);
});
test('real SQLite records: authentication, CSRF, idempotence, per-account isolation, delete and account revocation',async()=>{
 const app=await createApp({dbPath:':memory:',key:randomBytes(32),env:{NODE_ENV:'development',PUBLIC_ORIGIN:'http://localhost:3000',REGISTRATION_OPEN:'true'},serveStatic:false});
 const headers={origin:'http://localhost:3000','x-socialhub-request':'1','content-type':'application/json'};
 const register=async(email)=>{const res=await app.inject({method:'POST',url:'/api/auth/register',headers,payload:{email,name:'Test',password:'Strong-Password-3.0-'+randomBytes(5).toString('hex')}});assert.equal(res.statusCode,201,res.body);return res.cookies[0].name+'='+res.cookies[0].value};
 const request=(cookie,action,args,override={})=>app.inject({method:'POST',url:'/api/ultimate/records',headers:{...headers,...(cookie?{cookie}:{}),...override},payload:{action,args}});
 try{
  assert.equal((await request(null,'records.list',{collection:'drafts'})).statusCode,401);
  const a=await register('one@example.test'),b=await register('two@example.test');
  assert.equal((await request(a,'records.create',{collection:'drafts',value:draft},{origin:'https://evil.invalid'})).statusCode,403);
  assert.equal((await request(a,'records.create',{collection:'drafts',value:draft})).statusCode,200);
  const duplicate=await request(a,'records.create',{collection:'drafts',value:{...draft,caption:'Updated private record'}});assert.equal(duplicate.statusCode,200,duplicate.body);
  const list=(await request(a,'records.list',{collection:'drafts'})).json();assert.equal(list.records.length,1);assert.equal(list.records[0].value.caption,'Updated private record');
  assert.equal((await request(b,'records.list',{collection:'drafts'})).json().records.length,0);
  assert.equal((await request(b,'records.replace',{collection:'drafts',id:draft.draftId,value:draft})).statusCode,404);
  assert.equal((await request(b,'records.delete',{collection:'drafts',id:draft.draftId})).statusCode,404);
  assert.equal((await request(a,'records.create',{collection:'projects',value:project})).statusCode,200);
  assert.equal((await request(a,'records.create',{collection:'drafts',value:{...draft,platform:'wrong'}})).statusCode,400);
  assert.equal((await request(a,'records.delete',{collection:'drafts',id:draft.draftId})).statusCode,200);
  assert.equal((await request(a,'records.list',{collection:'drafts'})).json().records.length,0);
  assert.equal((await app.inject({method:'DELETE',url:'/api/account',headers:{...headers,cookie:a},payload:{confirm:'DELETE MY ACCOUNT'}})).statusCode,200);
  assert.equal((await request(a,'records.list',{collection:'projects'})).statusCode,401);
 }finally{await app.close()}
});
