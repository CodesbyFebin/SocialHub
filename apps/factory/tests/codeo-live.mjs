import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createApp} from '../server/app.ts';
const dir=await mkdtemp(join(tmpdir(),'codeo-live-')),origin='http://localhost:3000',headers={origin,'x-factory-request':'1'};
const app=await createApp({dataDir:dir,origin,production:false,githubLiveTestToken:process.env.CODEO_LIVE_GITHUB_TOKEN});
try{
 const reg=await app.inject({method:'POST',url:'/api/register',headers,payload:{email:'live-codeo@example.test',password:'long-test-password'}});
 assert.equal(reg.statusCode,200,reg.body);
 const h={...headers,cookie:String(reg.headers['set-cookie']).split(';')[0]};
 const scan=await app.inject({method:'POST',url:'/api/codeo/scan',headers:h,payload:{url:'https://github.com/octocat/Hello-World',duration:30,ratio:'vertical'}});
 assert.equal(scan.statusCode,201,scan.body);
 const p=scan.json();assert.equal(p.source.fullName.toLowerCase(),'octocat/hello-world');assert.equal(p.program.scenes.length,6);
 const clip={...p.program,scenes:[{...p.program.scenes[0],seconds:1}]};
 const compile=await app.inject({method:'POST',url:'/api/code2video',headers:h,payload:clip});assert.equal(compile.statusCode,201,compile.body);
 const queue=await app.inject({method:'POST',url:'/api/jobs',headers:h,payload:{...compile.json(),audio:false}});assert.equal(queue.statusCode,202,queue.body);
 let j;
 for(let i=0;i<200;i++){j=(await app.inject({url:'/api/jobs',headers:h})).json().find(x=>x.id===queue.json().id);if(['failed','completed'].includes(j.status))break;await new Promise(r=>setTimeout(r,250))}
 assert.equal(j.status,'completed',JSON.stringify(j));assert.match(j.result.sha256,/^[a-f0-9]{64}$/);
 assert.equal((await app.inject({url:'/api/jobs/'+j.id+'/contact-sheet.jpg',headers:h})).statusCode,200);
 console.log('PASS real public GitHub API → CODEO project → verified FFmpeg MP4 and contact sheet',p.source.fullName,j.result.sha256);
}finally{await app.close();await rm(dir,{recursive:true,force:true})}
