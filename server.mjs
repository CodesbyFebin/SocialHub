import http from 'node:http';
import {readFileSync, writeFileSync, existsSync, mkdirSync, chmodSync, realpathSync, rmSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
const root=dirname(fileURLToPath(import.meta.url));
const require=createRequire(import.meta.url);
process.umask(0o077);
const production=process.env.NODE_ENV!=='development';
const physical=realpathSync(root);
const domainMatch=physical.match(/\/domains\/([a-z0-9.-]+)\//i);
const logical=root.match(/\/domains\/([a-z0-9.-]+)\//i);
const domain=(domainMatch??logical)?.[1];
const origin=new URL(process.env.PUBLIC_ORIGIN??(domain?'https://'+domain:production?'https://invalid.invalid':'http://127.0.0.1:'+(process.env.PORT??3000))).origin;
if(production&&(origin==='https://invalid.invalid'||!origin.startsWith('https://')))throw new Error('Set the real HTTPS PUBLIC_ORIGIN.');
const data=resolve(process.env.SOCIALHUB_DATA_DIR??(domain?join(homedir(),'domains',domain,'socialhub-private'):join(homedir(),'.socialhub-private',new URL(origin).hostname)));
if(production&&(data===root||data.startsWith(root+'/')))throw new Error('Persistent private data must be outside release directory.');
mkdirSync(data,{recursive:true,mode:0o700});chmodSync(data,0o700);
const keyPath=join(data,'vault.key');
if(!existsSync(keyPath)){try{writeFileSync(keyPath,randomBytes(32),{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}}
const key=readFileSync(keyPath);if(key.length!==32)throw new Error('Invalid persistent vault key');
const env={...process.env,NODE_ENV:production?'production':'development',PUBLIC_ORIGIN:origin,REGISTRATION_OPEN:process.env.REGISTRATION_OPEN==='true'&&(!production||(process.env.SOCIALHUB_REGISTRATION_KEY?.length??0)>=24)?'true':'false',TELEGRAM_SCHEDULER_ENABLED:process.env.TELEGRAM_SCHEDULER_ENABLED==='true'?'true':'false'};
// Prefer an installed system FFmpeg; fall back to real installed npm binaries only.
function available(file,args){return file&&spawnSync(file,args,{timeout:6000,stdio:'ignore'}).status===0}
const mediaBins=[['FFMPEG_PATH','ffmpeg',()=>require('ffmpeg-static')],['FFPROBE_PATH','ffprobe',()=>require('@derhuerst/ffprobe-static')]];
for(const [key,system,pkg] of mediaBins){if(process.env[key])continue;if(available(system,['-version']))continue;try{const file=pkg();if(available(file,['-version']))process.env[key]=file;}catch{}}
process.env.CODEO_FONT_DIR=join(root,'fonts');
const {createApp:createSocial}=await import('./apps/socialhub/server/app.ts');
const {createApp:createFactory}=await import('./apps/factory/server/app.ts');
const dbPath=join(data,'socialhub.sqlite');
function prepareDeletion(uid){
 const db=new DatabaseSync(dbPath,{readOnly:true});
 try{
  if(db.prepare("SELECT id FROM factory_jobs WHERE user_id=? AND status IN ('queued','running')").get(uid)||db.prepare("SELECT id FROM factory_publish_attempts WHERE user_id=? AND status='submitting'").get(uid))throw Object.assign(Error('Wait for active rendering or upload before deleting the account.'),{statusCode:409});
  const jobs=db.prepare('SELECT id FROM factory_jobs WHERE user_id=?').all(uid),assets=db.prepare('SELECT id FROM factory_assets WHERE user_id=?').all(uid);
  return ()=>{for(const [kind,rows] of [['jobs',jobs],['assets',assets]])for(const row of rows)if(/^[0-9a-f-]{36}$/i.test(String(row.id)))try{rmSync(join(data,'factory',kind,String(row.id)),{recursive:true,force:true})}catch{console.error('Account media cleanup requires operator attention.')}};
 }finally{db.close();}
}
const social=await createSocial({env,dbPath,key,distDir:join(root,'apps/socialhub/dist'),beforeAccountDelete:prepareDeletion});
await social.ready();
// Internal requests use the real SocialHub route handlers, no loopback port or mock API.
const internal=async(url,init={})=>{
 const u=new URL(url);const method=init.method??'GET';
 if(u.origin!=='http://socialhub.internal'||!((u.pathname==='/api/auth/me'&&method==='GET')||(u.pathname==='/api/factory/import'&&method==='POST')))return new Response('Forbidden',{status:403});
 const result=await social.inject({method,url:u.pathname,headers:Object.fromEntries(new Headers(init.headers)),payload:init.body});
 return new Response(result.body,{status:result.statusCode,headers:{'content-type':String(result.headers['content-type']??'application/json')}});
};
const factory=await createFactory({dataDir:join(data,'factory'),unifiedDbPath:join(data,'socialhub.sqlite'),sarvamKey:process.env.SARVAM_API_KEY,automationOwnerId:process.env.AUTOMATION_OWNER_ID,uploadPostKey:process.env.UPLOAD_POST_API_KEY,uploadPostProfile:process.env.UPLOAD_POST_PROFILE,origin,production,distDir:join(root,'apps/factory/dist'),socialhubOrigin:'http://socialhub.internal',socialRequest:internal,openaiKey:process.env.OPENAI_API_KEY,openaiModel:process.env.OPENAI_MODEL,ollamaOrigin:process.env.OLLAMA_ORIGIN,ollamaModel:process.env.OLLAMA_MODEL,maxStorage:Number(process.env.MAX_STORAGE_BYTES??536870912)});
await factory.ready();
const server=http.createServer((req,res)=>{
 if(req.url==='/factory'){res.writeHead(308,{Location:'/factory/'});res.end();return;}
 if(req.url.startsWith('/factory/')){req.url=req.url.slice(8);factory.server.emit('request',req,res);}
 else social.server.emit('request',req,res);
});
const port=Number(process.env.PORT??3000);
server.listen(port,'0.0.0.0',()=>console.log('SocialHub Ultimate 4.0 shared hosting ready on port '+port));
let ending=false;
const stop=async()=>{if(ending)return;ending=true;server.close();await factory.close();await social.close();};
for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>{void stop().then(()=>process.exit(0));});
