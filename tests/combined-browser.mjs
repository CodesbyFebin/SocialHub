import { chromium } from '../apps/factory/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import http from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url)),dir=await mkdtemp(join(tmpdir(),'socialhub-browser-'));
const origin='http://127.0.0.1:3763';
const common={...process.env,NODE_ENV:'development',HOST:'127.0.0.1'};
const social=spawn(process.execPath,['server/index.ts'],{cwd:join(root,'apps/socialhub'),env:{...common,PORT:'3764',PUBLIC_ORIGIN:origin,DATABASE_PATH:join(dir,'social.sqlite'),REGISTRATION_OPEN:'true'},stdio:'inherit'});
const factory=spawn(process.execPath,['server/index.ts'],{cwd:join(root,'apps/factory'),env:{...common,PORT:'3765',DATA_DIR:join(dir,'factory'),APP_ORIGIN:origin,SOCIALHUB_INTERNAL_ORIGIN:'http://127.0.0.1:3764'},stdio:'inherit'});
const gateway=http.createServer((req,res)=>{const mount=req.url.startsWith('/factory/'),path=mount?req.url.slice(8):req.url;const upstream=http.request({host:'127.0.0.1',port:mount?3765:3764,path,method:req.method,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});upstream.on('error',()=>{res.writeHead(502);res.end()});req.pipe(upstream)});
await new Promise(r=>gateway.listen(3763,'127.0.0.1',r));
let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch(origin+'/api/health')).ok&&(await fetch(origin+'/factory/api/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(origin);await page.getByRole('button',{name:'Create an account'}).click();
 await page.getByLabel('Display name').fill('Local Integration');await page.getByLabel('Email').fill('integration@example.test');await page.getByLabel('Password',{exact:true}).fill('Test-only-password-123');
 await page.getByRole('button',{name:'Create private account'}).click();await page.getByRole('link',{name:'CODEO Studio',exact:true}).click();
 await page.getByRole('heading',{name:'Code2Video',exact:true}).waitFor();
 await page.getByRole('heading',{name:'Code2Video'}).waitFor();await page.getByLabel('JSON scene code').fill(JSON.stringify({title:'Browser proof',ratio:'vertical',scenes:[{heading:'Hello SocialHub',body:'Real code generated media.',seconds:1,theme:'forest',layout:'code',motion:'zoom'}]}));
 await page.getByRole('button',{name:'Save CODEO project'}).click();await page.getByText('Private CODEO project saved.').waitFor();
 await page.getByRole('link',{name:'Scene SRT'}).waitFor();
 await page.getByRole('button',{name:'Compile to storyboard'}).click();await page.getByText('Scene code compiled to real PNG assets and motion clips',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Render video'}).click();await page.getByText('Verified export',{exact:false}).waitFor({timeout:30000});
 await page.getByRole('button',{name:'Preview / download'}).click();await page.locator('video').waitFor();
 await page.getByRole('link',{name:'Contact sheet'}).waitFor();
 const size=await page.locator('video').evaluate(v=>new Promise((resolve,reject)=>{if(v.readyState>=1)return resolve([v.videoWidth,v.videoHeight]);v.onloadedmetadata=()=>resolve([v.videoWidth,v.videoHeight]);v.onerror=()=>reject(new Error('Video failed'));}));
 assert.deepEqual(size,[720,1280]);await page.getByRole('button',{name:'Add to SocialHub drafts'}).click();await page.getByText('Verified video saved to SocialHub private drafts.',{exact:false}).waitFor();
 await page.getByRole('link',{name:'SocialHub workspace'}).click();await page.getByText('Browser proof',{exact:true}).waitFor();assert.deepEqual(errors,[]);
 console.log('PASS: unified UI registration → shared session → durable CODEO project → motion compilation → actual render → MP4 metadata 720x1280 → private SocialHub draft, no JS errors');
}finally{await browser?.close();gateway.close();social.kill();factory.kill();await rm(dir,{recursive:true,force:true}).catch(()=>{})}
