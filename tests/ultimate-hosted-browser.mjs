import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
const dir=await mkdtemp(join(tmpdir(),'ultimate-hosted-browser-'));const port=38841,base='http://127.0.0.1:'+port,invite=randomBytes(24).toString('hex');
const proc=spawn(process.execPath,['server.mjs'],{cwd:resolve('.'),env:{...process.env,NODE_ENV:'development',PORT:String(port),PUBLIC_ORIGIN:base,SOCIALHUB_DATA_DIR:dir,REGISTRATION_OPEN:'true',SOCIALHUB_REGISTRATION_KEY:invite,OPENAI_API_KEY:'',OPENAI_MODEL:'',OLLAMA_ORIGIN:'',OLLAMA_MODEL:''},stdio:'inherit'});
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}:{})});const context=await browser.newContext({viewport:{width:1440,height:900}});
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}assert(ready);
 assert.equal((await fetch(base+'/ultimate/',{redirect:'manual'})).status,302);
 const r=await context.request.post(base+'/api/auth/register',{headers:{origin:base,'x-socialhub-request':'1'},data:{email:'ultimate-browser@example.test',name:'Ultimate',password:'Strong-'+randomBytes(24).toString('hex'),invite}});assert.equal(r.status(),201,await r.text());
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy'))errors.push(m.text())});
 await page.goto(base+'/ultimate/');await page.getByText('Private hosted workspace / SQLite',{exact:false}).first().waitFor();await page.getByText('in the app database',{exact:true}).waitFor();
 const nav=page.locator('aside[aria-label="Workspace"]');
 await nav.getByRole('button',{name:'Social drafts',exact:true}).click();await page.getByPlaceholder('Draft title').fill('Hosted real SQLite draft');await page.getByPlaceholder('Paste or write the caption here…').fill('Stored on the authenticated server.');
 await page.getByRole('button',{name:'Save draft',exact:true}).click();await page.getByText('Saved ✓ draft',{exact:false}).waitFor();
 const records=await context.request.post(base+'/api/ultimate/records',{headers:{origin:base,'x-socialhub-request':'1'},data:{action:'records.list',args:{collection:'drafts'}}});const data=await records.json();assert.equal(data.records[0].value.title,'Hosted real SQLite draft');
 await page.reload();await page.getByText('in the app database',{exact:true}).waitFor();await nav.getByRole('button',{name:/^Social drafts/}).click();await page.getByText('Hosted real SQLite draft',{exact:true}).waitFor();
 await nav.getByRole('button',{name:'AI & Video Factory',exact:true}).click();await page.getByText('Not configured. Local analysis remains available.',{exact:true}).waitFor();assert(await page.getByRole('button',{name:'Generate with configured AI'}).isDisabled());
 await nav.getByRole('button',{name:'Video Automation',exact:true}).click();await page.getByText('Unified SQLite',{exact:true}).waitFor();assert(await page.getByRole('button',{name:'Submit immediate publication'}).isDisabled());
 await page.getByRole('textbox',{name:'Title (English)'}).fill('Actual browser automation');await page.getByRole('textbox',{name:/Storyboard/}).fill('A real video, built from scene data.');await page.getByRole('spinbutton',{name:'Seconds per scene'}).fill('2');await page.getByRole('button',{name:'Compile & render MP4'}).click();
 await page.getByRole('button',{name:'Select for publishing'}).first().waitFor({timeout:45000});assert(await page.getByRole('button',{name:'Submit immediate publication'}).isDisabled());
 assert.deepEqual(errors,[]);console.log('PASS: hosted authenticated UI, actual server record save and reload, AI fail-closed, no CSP or JavaScript errors');
}finally{await context.close();await browser.close();proc.kill();await new Promise(r=>proc.once('exit',r));await rm(dir,{recursive:true,force:true})}
