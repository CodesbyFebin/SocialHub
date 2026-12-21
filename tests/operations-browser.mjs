import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomBytes,createHash} from 'node:crypto';
const dir=await mkdtemp(join(tmpdir(),'socialhub5-browser-'));const source=join(dir,'source.mp4');
const make=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=25','-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','4','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-threads','1','-y',source],{encoding:'utf8'});assert.equal(make.status,0,make.stderr);
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}:{})});
const port=38853,base='http://127.0.0.1:'+port,invite=randomBytes(24).toString('hex');
const server=spawn(process.execPath,['server.mjs'],{cwd:resolve('.'),env:{...process.env,NODE_ENV:'development',PORT:String(port),PUBLIC_ORIGIN:base,SOCIALHUB_DATA_DIR:join(dir,'private'),REGISTRATION_OPEN:'true',SOCIALHUB_REGISTRATION_KEY:invite,OPENAI_API_KEY:'',SARVAM_API_KEY:'',UPLOAD_POST_API_KEY:'',UPLOAD_POST_PROFILE:'',AUTOMATION_OWNER_ID:''},stdio:'inherit'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function verify(mode){
 const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
 try{
  if(mode==='hosted'){const r=await context.request.post(base+'/api/auth/register',{headers:{origin:base,'x-socialhub-request':'1'},data:{email:'ops@example.test',name:'Operations',password:'Strong-'+randomBytes(24).toString('hex'),invite}});assert.equal(r.status(),201,await r.text());}
  const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy'))errors.push(m.text())});
  await page.goto(mode==='hosted'?base+'/ultimate/':pathToFileURL(resolve('standalone/index.html')).href);
  const side=page.locator('aside[aria-label="Workspace"]');
  await side.getByRole('button',{name:'Operations Studio',exact:true}).click();
  const nav=page.getByRole('navigation',{name:'Operations navigation'});await nav.getByRole('button',{name:'Brands',exact:true}).click();
  await page.getByRole('textbox',{name:'Brand name'}).fill('Verified operations');await page.getByRole('textbox',{name:'Brand voice'}).fill('Evidence-first');
  await page.getByLabel('YouTube',{exact:true}).check();await page.getByRole('button',{name:'Save brand',exact:true}).click();
  await page.getByText('Saved to your workspace.',{exact:true}).waitFor();
  await page.getByRole('combobox',{name:'Active brand'}).selectOption({label:'Verified operations'});
  await nav.getByRole('button',{name:'Character Engine',exact:true}).click();
  await page.getByRole('textbox',{name:'Character name',exact:true}).fill('Appu');await page.getByRole('textbox',{name:'Continuity rules'}).fill('Blue scarf');
  await page.getByRole('button',{name:'Save character'}).click();await page.getByText('Saved to your workspace.',{exact:true}).waitFor();await page.getByText('Appu',{exact:true}).waitFor();
  await nav.getByRole('button',{name:'Composer',exact:true}).click();
  await page.getByRole('textbox',{name:'Draft title',exact:true}).fill('Private editorial draft');await page.getByRole('textbox',{name:'Caption',exact:true}).fill('Original user content.');
  await page.getByRole('combobox',{name:'Character',exact:true}).selectOption({label:'Appu'});await page.getByRole('button',{name:'Save editorial draft'}).click();
  await page.getByText('Private editorial draft',{exact:true}).waitFor();await page.getByRole('button',{name:'Submit for review'}).click();
  await page.getByRole('button',{name:'Approve',exact:true}).click();await page.getByRole('button',{name:'Schedule locally'}).click();await page.getByText('Scheduled in the editorial calendar. No provider request sent.').waitFor();
  await nav.getByRole('button',{name:'Agent Gateway'}).click();await page.getByRole('textbox',{name:'Proposed title'}).fill('Agent private draft');await page.getByRole('textbox',{name:'Proposed caption'}).fill('Approved action; no provider call.');
  await page.getByRole('button',{name:'Queue action for approval'}).click();await page.getByRole('button',{name:'Approve & execute'}).click();await page.getByText(/Actual workspace result: ops_drafts/).waitFor();
  await nav.getByRole('button',{name:'Composer'}).click();await page.getByText('Agent private draft',{exact:true}).waitFor();
  await nav.getByRole('button',{name:'Unified Inbox'}).click();await page.getByRole('textbox',{name:'Message author'}).fill('Imported author');await page.getByRole('textbox',{name:'Actual message'}).fill('What is the price?');await page.getByRole('button',{name:'Save inbox case'}).click();await page.getByText('Imported author · Instagram').waitFor();
  await nav.getByRole('button',{name:'Automations',exact:true}).click();await page.getByRole('textbox',{name:'Rule name'}).fill('Price reply');await page.getByRole('textbox',{name:'Keyword',exact:true}).fill('price');await page.getByRole('textbox',{name:'Proposed reply'}).fill('I will verify the price.');
  await page.getByRole('button',{name:'Save rule'}).click();await page.getByRole('button',{name:'Evaluate inbox'}).click();await page.getByText('1 reviewable reply proposals created.').waitFor();
  await nav.getByRole('button',{name:'Agent Gateway'}).click();await page.getByRole('button',{name:'Approve & execute'}).click();await page.getByText(/Actual workspace result: ops_inbox/).waitFor();
  await nav.getByRole('button',{name:'Unified Inbox'}).click();await page.getByText('Reply draft: I will verify the price.').waitFor();
  await nav.getByRole('button',{name:'Analytics & Learn'}).click();await page.getByRole('textbox',{name:'Post title'}).fill('Imported metric');await page.getByRole('spinbutton',{name:'views',exact:true}).fill('123');await page.getByRole('spinbutton',{name:'retention',exact:true}).fill('60');await page.getByRole('button',{name:'Save observation'}).click();await page.getByText('Imported metric',{exact:true}).waitFor();
  await nav.getByRole('button',{name:'Media & Templates'}).click();await page.getByRole('textbox',{name:'Asset name'}).fill('Owned image');await page.getByRole('combobox',{name:'Rights declaration'}).selectOption('owned');await page.getByRole('button',{name:'Save rights record'}).click();await page.getByText('Owned image',{exact:true}).waitFor();
  await nav.getByRole('button',{name:'Channels (16)'}).click();assert.equal(await page.getByRole('link',{name:'Open platform'}).count(),16);
  await nav.getByRole('button',{name:'DB Sync & Release'}).click();const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Export operations backup'}).click();const backup=await dl;const dest=join(dir,mode+'-backup.json');await backup.saveAs(dest);const saved=JSON.parse(await readFile(dest,'utf8'));assert.equal(saved.records.ops_brands.length,1);assert.equal(saved.records.ops_requests.filter(r=>r.status==='executed').length,2);
  await page.reload();await side.getByRole('button',{name:'Operations Studio',exact:true}).click();await nav.getByRole('button',{name:'Character Engine'}).click();await page.getByText('Appu',{exact:true}).waitFor();
  await nav.getByRole('button',{name:'Clip Factory & Polish'}).click();await page.getByLabel('Source video',{exact:true}).setInputFiles(source);await page.getByText(/Source duration: 4.00 seconds/).waitFor();await page.getByRole('spinbutton',{name:'Clip start seconds'}).fill('1');await page.getByRole('spinbutton',{name:'Clip length seconds'}).fill('2');await page.getByRole('textbox',{name:'Clip caption'}).fill('Actual source clip');await page.getByRole('button',{name:'Render actual clip'}).click();
  const anchor=page.getByRole('link',{name:mode==='hosted'?'Download verified MP4':'Download local clip'});await anchor.waitFor({timeout:60000});
  let output,ext;
  if(mode==='hosted'){const href=await anchor.getAttribute('href');const res=await context.request.get(base+href);assert.equal(res.status(),200);output=await res.body();ext='mp4';}
  else{const p=page.waitForEvent('download');await anchor.click();const d=await p;ext=d.suggestedFilename().split('.').at(-1);const out=join(dir,'download.'+ext);await d.saveAs(out);output=await readFile(out);}
  const path=join(dir,mode+'-clip.'+ext);await writeFile(path,output);
  const probe=spawnSync('ffprobe',['-v','error','-show_entries','stream=codec_name,codec_type,width,height:format=duration,size','-of','json',path],{encoding:'utf8'});assert.equal(probe.status,0,probe.stderr);const info=JSON.parse(probe.stdout);const stream=info.streams.find(s=>s.codec_type==='video');assert.equal(stream.width,720);assert.equal(stream.height,1280);assert(Number(info.format.duration)>1.2&&Number(info.format.duration)<3.2);
  if(mode==='hosted')assert(info.streams.some(s=>s.codec_type==='audio'));else assert.equal(info.streams.some(s=>s.codec_type==='audio'),false);
  const sha=createHash('sha256').update(output).digest('hex');assert((await page.locator('body').innerText()).includes(sha));
  if(process.env.PROOF_DIR){await mkdir(process.env.PROOF_DIR,{recursive:true});await writeFile(join(process.env.PROOF_DIR,mode+'-clip.'+ext),output);await writeFile(join(process.env.PROOF_DIR,mode+'-clip.json'),JSON.stringify({sha256:sha,probe:info},null,2));}
  if(mode==='offline')assert.deepEqual(requests,[]);
  assert.deepEqual(errors,[]);console.log('PASS: '+mode+' operations, persistent brand/character, review-gated actions, rule evaluation, user metrics, rights, 16 destinations, backup and actual clip',JSON.stringify(info));
 }finally{await context.close();}
}
try{let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health')).ok){ready=true;break}}catch{}await sleep(200)}assert(ready);await verify('offline');await verify('hosted');}finally{await browser.close();server.kill();await new Promise(r=>server.once('exit',r));await rm(dir,{recursive:true,force:true});}
