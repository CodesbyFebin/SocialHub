import Fastify, {type FastifyRequest,type FastifyReply} from 'fastify';
import cookie from '@fastify/cookie';import helmet from '@fastify/helmet';import rateLimit from '@fastify/rate-limit';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,randomUUID,scrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdirSync,existsSync,createReadStream,statSync} from 'node:fs';
import {writeFile,rm,statfs,stat,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {z} from 'zod';
import {analyze,generateScript,generateLocalScript} from './ai.ts';
import {sceneProgram,compileSceneMedia,sceneRendererReady,type SceneProgram} from './code2video.ts';
import {parseRepository,scanPublicRepository,repositoryProgram,storyboardSrt,RepositoryError,type RepoSnapshot} from './codeo.ts';
import {command,detect,probe,render,renderSchema,makeSrt,type MediaInfo,type RenderInput} from './media.ts';

const scryptAsync=promisify(scrypt);
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const credentials=z.object({email:z.email().max(254).transform(s=>s.toLowerCase()),password:z.string().min(12).max(128),invite:z.string().max(256).optional()}).strict();
const idSchema=z.string().uuid();
type Row=Record<string,any>;
export type Config={dataDir:string;origin:string;production:boolean;invite?:string;openaiKey?:string;openaiModel?:string;maxStorage?:number;distDir?:string;socialhubOrigin?:string;ollamaOrigin?:string;ollamaModel?:string;socialRequest?:typeof fetch;githubLiveTestToken?:string};
export async function createApp(config:Config){
  if(config.production&&config.githubLiveTestToken)throw new Error('GitHub live-test credentials are not allowed in production.');
  if(config.production&&(!config.origin.startsWith('https://')||(!config.socialhubOrigin&&(!config.invite||config.invite.length<24))))throw new Error('Production requires HTTPS APP_ORIGIN and a registration key of at least 24 characters.');
  const root=resolve(config.dataDir),assetsDir=join(root,'assets'),jobsDir=join(root,'jobs'),dist=resolve(config.distDir??'dist');
  mkdirSync(assetsDir,{recursive:true,mode:0o700});mkdirSync(jobsDir,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(root,'factory.sqlite'));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL,created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),name TEXT NOT NULL,info TEXT NOT NULL,bytes INTEGER NOT NULL,created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),input TEXT NOT NULL,status TEXT NOT NULL,stage TEXT NOT NULL,progress INTEGER NOT NULL,created INTEGER NOT NULL,result TEXT,error TEXT);
  CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),content TEXT NOT NULL,created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS codeo_projects(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,program TEXT NOT NULL,source TEXT,revision INTEGER NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS codeo_owner ON codeo_projects(user_id,updated);
  CREATE INDEX IF NOT EXISTS jobs_owner ON jobs(user_id,created); CREATE INDEX IF NOT EXISTS assets_owner ON assets(user_id,created);
  UPDATE jobs SET status='failed',stage='Interrupted',error='Server restarted during rendering. Submit again.' WHERE status IN ('queued','running');
  DELETE FROM sessions WHERE expires < unixepoch()*1000;`);
  // Remove abandoned partial render directories after a restart.
  for(const row of db.prepare("SELECT id FROM jobs WHERE status='failed'").all())await rm(join(jobsDir,String(row.id)),{recursive:true,force:true});
  const maxStorage=config.maxStorage??2*1024**3;
  if(!Number.isSafeInteger(maxStorage)||maxStorage<256*1024**2)throw new Error('MAX_STORAGE_BYTES must be an integer of at least 256 MiB.');
  const sharedUsers=new WeakMap<FastifyRequest,{id:string;email:string}>();
  const sharedOrigin=config.socialhubOrigin ? new URL(config.socialhubOrigin) : undefined;
  if(sharedOrigin&&(sharedOrigin.pathname!=='/'||sharedOrigin.search||sharedOrigin.hash||sharedOrigin.username||sharedOrigin.password||!['http:','https:'].includes(sharedOrigin.protocol)))throw new Error('Invalid SocialHub internal origin.');
  const app=Fastify({logger:false,bodyLimit:100*1024,requestTimeout:30000,connectionTimeout:30000});
  await app.register(cookie);
  await app.register(helmet,{contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'","blob:","data:"],mediaSrc:["'self'","blob:"],connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],upgradeInsecureRequests:config.production?[]:null}},strictTransportSecurity:config.production?{maxAge:31536000}:false});
  await app.register(rateLimit,{max:120,timeWindow:'1 minute'});
  app.addContentTypeParser('application/octet-stream',{parseAs:'buffer',bodyLimit:32*1024**2},(_req,body,done)=>done(null,body));
  app.addHook('onRequest',async(req,reply)=>{
    if(req.url.startsWith('/api/')){reply.header('Cache-Control','no-store');if(!['GET','HEAD','OPTIONS'].includes(req.method)&&(req.headers.origin!==config.origin||req.headers['x-factory-request']!=='1'))return reply.code(403).send({error:'Cross-origin or missing request header.'})}
  });
  app.setErrorHandler((error,req,reply)=>{if(error instanceof z.ZodError)return reply.code(400).send({error:'Invalid input.',issues:error.issues.map(i=>({path:i.path.join('.'),message:i.message}))});const code=(error as {statusCode?:number}).statusCode??500;return reply.code(code>=400&&code<500?code:500).send({error:code>=400&&code<500?'Request rejected.':'Server operation failed.'})});
  if(sharedOrigin)app.addHook('onRequest',async(req,reply)=>{
    if(!req.url.startsWith('/api/')||req.url==='/api/health')return;
    if(['/api/register','/api/login','/api/logout'].includes(req.url.split('?')[0]))return reply.code(403).send({error:'Use SocialHub account settings.'});
    const token=req.cookies.socialhub_session;
    if(!token||!/^[A-Za-z0-9_-]{32,128}$/.test(token))return reply.code(401).send({error:'Sign in to SocialHub.'});
    try{
      const r=await (config.socialRequest??fetch)(new URL('/api/auth/me',sharedOrigin),{headers:{cookie:'socialhub_session='+token},redirect:'error',signal:AbortSignal.timeout(5000)});
      if(!r.ok)return reply.code(r.status===401?401:503).send({error:'SocialHub session unavailable.'});
      const u=z.object({id:z.string().uuid(),email:z.email()}).parse(await r.json());
      db.prepare('INSERT OR IGNORE INTO users(id,email,password,created) VALUES(?,?,?,?)').run(u.id,u.id+'@socialhub.invalid','!socialhub-sso',Date.now());
      // Shared identity is bound to the immutable SocialHub user ID, never to a claimed email.
      if(!db.prepare("SELECT id FROM users WHERE id=? AND password='!socialhub-sso'").get(u.id))return reply.code(409).send({error:'Account identity conflict.'});
      sharedUsers.set(req,u);
    }catch{return reply.code(503).send({error:'SocialHub session verification unavailable.'});}
  });
  function auth(req:FastifyRequest,reply:FastifyReply):string|null{
    if(sharedOrigin){const u=sharedUsers.get(req);if(u)return u.id;reply.code(401).send({error:'Sign in to SocialHub.'});return null;}

    const token=req.cookies.factory;if(!token||!/^[a-f0-9]{64}$/.test(token)){reply.code(401).send({error:'Sign in required.'});return null;}
    const row=db.prepare('SELECT user_id FROM sessions WHERE token=? AND expires>?').get(sha(token),Date.now());
    if(!row){reply.code(401).send({error:'Sign in required.'});return null;}return String(row.user_id);
  }
  function issue(reply:FastifyReply,id:string){const token=randomBytes(32).toString('hex');db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(token),id,Date.now()+7*86400_000);reply.setCookie('factory',token,{httpOnly:true,secure:config.production,sameSite:'strict',path:'/',maxAge:7*86400});}
  async function passwordHash(password:string,salt:string){return (await scryptAsync(password,salt,64)) as Buffer}
  const dummySalt=randomBytes(16).toString('hex');
  app.post('/api/register',{config:{rateLimit:{max:5,timeWindow:'1 minute'}}},async(req,reply)=>{
    const c=credentials.parse(req.body);if(config.invite&&(!c.invite||!timingSafeEqual(Buffer.from(sha(c.invite)),Buffer.from(sha(config.invite)))))return reply.code(403).send({error:'Invalid registration key.'});
    const salt=randomBytes(16).toString('hex'),digest=await passwordHash(c.password,salt),id=randomUUID();
    try{db.prepare('INSERT INTO users VALUES(?,?,?,?)').run(id,c.email,salt+':'+digest.toString('hex'),Date.now())}catch{return reply.code(409).send({error:'Account cannot be registered.'})}
    issue(reply,id);return {email:c.email};
  });
  app.post('/api/login',{config:{rateLimit:{max:8,timeWindow:'1 minute'}}},async(req,reply)=>{
    const c=credentials.parse(req.body),row=db.prepare('SELECT * FROM users WHERE email=?').get(c.email) as Row|undefined;
    const [salt,stored]=row?String(row.password).split(':'):[dummySalt,'00'.repeat(64)];
    const digest=await passwordHash(c.password,salt);
    if(!timingSafeEqual(digest,Buffer.from(stored,'hex'))||!row)return reply.code(401).send({error:'Invalid credentials.'});
    issue(reply,row.id);return {email:c.email};
  });
  app.post('/api/logout',async(req,reply)=>{if(req.cookies.factory)db.prepare('DELETE FROM sessions WHERE token=?').run(sha(req.cookies.factory));reply.clearCookie('factory',{path:'/',secure:config.production,sameSite:'strict',httpOnly:true});return {ok:true}});
  app.get('/api/me',async(req,reply)=>{const id=auth(req,reply);if(!id)return;const row=db.prepare('SELECT email FROM users WHERE id=?').get(id);return {email:sharedUsers.get(req)?.email??row?.email}});
  let mediaReady=false,ttsReady=false;try{const enc=await command('ffmpeg',['-hide_banner','-encoders'],{timeout:5000});const filters=await command('ffmpeg',['-hide_banner','-filters'],{timeout:5000});await command('ffprobe',['-version'],{timeout:5000});ttsReady=filters.includes('flite');mediaReady=enc.includes('libx264')&&enc.includes('aac')&&filters.includes('subtitles')&&filters.includes('zoompan')}catch{}
  const codeoReady=await sceneRendererReady();
  const externalAI=Boolean(config.openaiKey&&config.openaiModel),localModel=Boolean(config.ollamaOrigin&&config.ollamaModel);
  app.get('/api/health',async(_req,reply)=>reply.code(mediaReady?200:503).send({status:mediaReady?'ready':'media-unavailable',ffmpeg:mediaReady,codeo:codeoReady}));
  app.get('/api/capabilities',async(req,reply)=>{if(!auth(req,reply))return;return {ffmpeg:mediaReady,localAnalysis:true,tts:ttsReady,externalAI,externalModel:externalAI?config.openaiModel:null,localModel:localModel?config.ollamaModel:null,registrationKeyRequired:Boolean(config.invite),maxDuration:90,maxUploadMiB:32,codeo:{sceneRenderer:codeoReady,publicGitHubScan:true,layouts:['card','title','code','metric'],motion:['still','zoom'],maxProjects:50}}});
  app.post('/api/analyze',async(req,reply)=>{if(!auth(req,reply))return;const body=z.object({text:z.string().trim().min(10).max(10000)}).parse(req.body);return analyze(body.text)});
  app.post('/api/generate',{config:{rateLimit:{max:5,timeWindow:'1 minute'}}},async(req,reply)=>{
    if(!auth(req,reply))return;
    const body=z.object({prompt:z.string().trim().min(10).max(5000),consent:z.literal(true),provider:z.enum(['openai','ollama']).default('openai')}).parse(req.body);
    if(body.provider==='openai'?!externalAI:!localModel)return reply.code(503).send({error:'Selected model is not configured. Local analysis works without credentials.'});
    try{return body.provider==='openai'?await generateScript(body.prompt,config.openaiKey!,config.openaiModel!):await generateLocalScript(body.prompt,config.ollamaOrigin!,config.ollamaModel!)}catch{return reply.code(502).send({error:'AI provider unavailable or rejected the request. No substitute content generated.'})}
  });
  const draftSchema=z.object({title:z.string().trim().min(1).max(120),channel:z.string().max(100),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')),script:z.string().max(10000),brief:z.string().max(5000),ratio:z.enum(['vertical','landscape','square']),clips:z.array(z.object({assetId:idSchema,start:z.number().min(0).max(3600),duration:z.number().min(1).max(90)})).max(8),caption:z.string().max(4000),audio:z.boolean(),voiceover:z.boolean().default(false),voice:z.enum(['slt','rms','awb','kal','kal16']).default('slt')}).strict();
  app.get('/api/drafts',async(req,reply)=>{const uid=auth(req,reply);if(!uid)return;return db.prepare('SELECT * FROM drafts WHERE user_id=? ORDER BY created DESC').all(uid).map(r=>({id:r.id,created:r.created,...JSON.parse(String(r.content))}))});
  app.post('/api/drafts',async(req,reply)=>{const uid=auth(req,reply);if(!uid)return;const d=draftSchema.parse(req.body);if(Number(db.prepare('SELECT count(*) n FROM drafts WHERE user_id=?').get(uid)?.n)>=100)return reply.code(409).send({error:'Draft limit reached.'});for(const c of d.clips)if(!db.prepare('SELECT id FROM assets WHERE id=? AND user_id=?').get(c.assetId,uid))return reply.code(404).send({error:'Asset not found.'});const id=randomUUID(),created=Date.now();db.prepare('INSERT INTO drafts VALUES(?,?,?,?)').run(id,uid,JSON.stringify(d),created);return reply.code(201).send({id,created,...d})});
  app.delete('/api/drafts/:id',async(req,reply)=>{const uid=auth(req,reply);if(!uid)return;const id=idSchema.parse((req.params as {id:string}).id);if(!db.prepare('DELETE FROM drafts WHERE id=? AND user_id=?').run(id,uid).changes)return reply.code(404).send({error:'Not found.'});return {ok:true}});
  // CODEO projects have their own durable owner/revision boundary; the source
  // snapshot is server-created from the real public API, never client asserted.
  const project=(r:Row)=>({id:r.id,program:JSON.parse(r.program),source:r.source?JSON.parse(r.source):null,revision:r.revision,created:r.created,updated:r.updated});
  const projectCount=(uid:string)=>Number(db.prepare('SELECT count(*) n FROM codeo_projects WHERE user_id=?').get(uid)?.n);
  const insertProject=(uid:string,program:SceneProgram,source:RepoSnapshot|null)=>{
    const id=randomUUID(),t=Date.now();
    db.prepare('INSERT INTO codeo_projects VALUES(?,?,?,?,0,?,?)').run(id,uid,JSON.stringify(program),source?JSON.stringify(source):null,t,t);
    return project(db.prepare('SELECT * FROM codeo_projects WHERE id=?').get(id)!);
  };
  app.get('/api/codeo/projects',async(req,reply)=>{const uid=auth(req,reply);if(!uid)return;return db.prepare('SELECT * FROM codeo_projects WHERE user_id=? ORDER BY updated DESC LIMIT 50').all(uid).map(project)});
  app.post('/api/codeo/projects',async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;const {program}=z.object({program:sceneProgram}).strict().parse(req.body);
    if(projectCount(uid)>=50)return reply.code(409).send({error:'CODEO project limit reached.'});
    return reply.code(201).send(insertProject(uid,program,null));
  });
  let scanning=false;
  app.post('/api/codeo/scan',{config:{rateLimit:{max:4,timeWindow:'1 minute'}}},async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;
    const data=z.object({url:z.string().max(220),ratio:z.enum(['vertical','landscape','square']),duration:z.union([z.literal(30),z.literal(60),z.literal(90)])}).strict().parse(req.body);
    try{parseRepository(data.url)}catch(e){return reply.code(400).send({error:(e as Error).message});}
    if(projectCount(uid)>=50)return reply.code(409).send({error:'CODEO project limit reached.'});
    if(scanning)return reply.code(429).send({error:'Repository scanner busy; retry shortly.'});
    scanning=true;
    try{
      const source=await scanPublicRepository(data.url,config.githubLiveTestToken);
      if(projectCount(uid)>=50)return reply.code(409).send({error:'CODEO project limit reached.'});
      return reply.code(201).send(insertProject(uid,repositoryProgram(source,data.ratio,data.duration),source));
    }catch(e){return reply.code(e instanceof RepositoryError?e.status:502).send({error:e instanceof RepositoryError?e.message:'Unable to verify repository scan.'});}
    finally{scanning=false;}
  });
  app.put('/api/codeo/projects/:id',async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;
    const {id}=z.object({id:idSchema}).parse(req.params),data=z.object({revision:z.number().int().nonnegative(),program:sceneProgram}).strict().parse(req.body);
    const row=db.prepare('SELECT revision FROM codeo_projects WHERE user_id=? AND id=?').get(uid,id);
    if(!row)return reply.code(404).send({error:'CODEO project not found.'});
    if(row.revision!==data.revision)return reply.code(409).send({error:'Project changed in another editor. Reload its saved version.'});
    db.prepare('UPDATE codeo_projects SET program=?,revision=revision+1,updated=? WHERE id=? AND user_id=? AND revision=?').run(JSON.stringify(data.program),Date.now(),id,uid,data.revision);
    return project(db.prepare('SELECT * FROM codeo_projects WHERE id=? AND user_id=?').get(id,uid)!);
  });
  app.delete('/api/codeo/projects/:id',async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;
    const {id}=z.object({id:idSchema}).parse(req.params);
    if(!db.prepare('DELETE FROM codeo_projects WHERE user_id=? AND id=?').run(uid,id).changes)return reply.code(404).send({error:'CODEO project not found.'});
    return {ok:true};
  });
  app.get('/api/codeo/projects/:id/:file',async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;
    const {id,file}=z.object({id:idSchema,file:z.enum(['program.json','storyboard.srt'])}).parse(req.params);
    const row=db.prepare('SELECT program,source FROM codeo_projects WHERE user_id=? AND id=?').get(uid,id);
    if(!row)return reply.code(404).send({error:'CODEO project not found.'});
    reply.header('Content-Disposition','attachment; filename="'+file+'"');
    return file==='storyboard.srt'?reply.type('application/octet-stream').send(storyboardSrt(sceneProgram.parse(JSON.parse(String(row.program))))):reply.type('application/json').send({program:JSON.parse(String(row.program)),source:row.source?JSON.parse(String(row.source)):null});
  });
  function asset(row:Row){return {id:row.id,name:row.name,bytes:row.bytes,created:row.created,...JSON.parse(row.info)}}
  function job(row:Row){return {id:row.id,input:JSON.parse(row.input),status:row.status,stage:row.stage,progress:row.progress,created:row.created,result:row.result?JSON.parse(row.result):null,error:row.error}}
  app.get('/api/assets',async(req,reply)=>{const id=auth(req,reply);if(!id)return;return db.prepare('SELECT * FROM assets WHERE user_id=? ORDER BY created DESC').all(id).map(asset)});
  let uploadBusy=false;
  app.post('/api/code2video',{config:{rateLimit:{max:3,timeWindow:'1 minute'}}},async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;if(!mediaReady||!codeoReady)return reply.code(503).send({error:'FFmpeg or CODEO scene renderer unavailable.'});
    const program=sceneProgram.parse(req.body);
    if(uploadBusy)return reply.code(429).send({error:'Media compilation busy.'});
    const count=Number(db.prepare('SELECT count(*) n FROM assets WHERE user_id=?').get(uid)?.n);
    if(count+program.scenes.length>40)return reply.code(409).send({error:'Asset limit reached.'});
    const storage=await statfs(root);if(storage.bavail*storage.bsize<512*1024**2)return reply.code(507).send({error:'Insufficient disk space.'});
    if(uploadBusy)return reply.code(429).send({error:'Media compilation busy.'});uploadBusy=true;
    const created:{id:string;name:string;info:MediaInfo;bytes:number;duration:number}[]=[];const paths:string[]=[];
    try{
      if(Number(db.prepare('SELECT count(*) n FROM assets WHERE user_id=?').get(uid)?.n)+program.scenes.length>40)return reply.code(409).send({error:'Asset limit reached.'});
      const usedStorage=()=>Number(db.prepare('SELECT COALESCE(sum(bytes),0) n FROM assets').get()?.n)+db.prepare("SELECT result FROM jobs WHERE status='completed'").all().reduce((n,r)=>n+Number(JSON.parse(String(r.result)).bytes??0),0)+Number(db.prepare("SELECT count(*) n FROM jobs WHERE status IN ('queued','running')").get()?.n)*128*1024**2;
      // Reserve a conservative maximum for generated motion assets before rendering.
      if(usedStorage()+program.scenes.reduce((n,x)=>n+(x.motion==='zoom'?Math.ceil(x.seconds*600000)+1024**2:1024**2),0)>maxStorage)return reply.code(409).send({error:'Storage limit reached.'});
      for(const scene of program.scenes){const id=randomUUID(),path=join(assetsDir,id);paths.push(path);const info=await compileSceneMedia(scene,program.ratio,path);const bytes=(await stat(path)).size;created.push({id,name:scene.heading+(info.kind==='video'?'.mp4':'.png'),info,bytes,duration:scene.seconds});}
      if(usedStorage()+created.reduce((n,a)=>n+a.bytes,0)>maxStorage)throw new Error('Storage limit.');
      db.exec('BEGIN IMMEDIATE');try{for(const a of created)db.prepare('INSERT INTO assets VALUES(?,?,?,?,?,?)').run(a.id,uid,a.name,JSON.stringify(a.info),a.bytes,Date.now());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e;}
      return reply.code(201).send({title:program.title,ratio:program.ratio,clips:created.map(x=>({assetId:x.id,start:0,duration:x.duration}))});
    }catch{await Promise.all(paths.map(x=>rm(x,{force:true})));return reply.code(422).send({error:'Scene compilation failed; check FFmpeg fonts and storage.'});}
    finally{uploadBusy=false;}
  });
  app.post('/api/assets',{bodyLimit:32*1024**2,config:{rateLimit:{max:12,timeWindow:'1 minute'}}},async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;if(!mediaReady)return reply.code(503).send({error:'FFmpeg is unavailable.'});
    const name=z.string().min(1).max(180).parse(req.headers['x-filename']);const content=req.body;if(!Buffer.isBuffer(content))return reply.code(415).send({error:'Raw binary upload required.'});
    if(uploadBusy)return reply.code(429).send({error:'Another upload is being validated; retry.'});
    uploadBusy=true;const id=randomUUID(),path=join(assetsDir,id);
    try{
      const count=Number(db.prepare('SELECT count(*) n FROM assets WHERE user_id=?').get(uid)?.n);
      const bytes=Number(db.prepare('SELECT coalesce(sum(bytes),0) n FROM assets').get()?.n);
      const exportBytes=db.prepare("SELECT result FROM jobs WHERE status='completed'").all().reduce((s,r)=>s+Number(JSON.parse(String(r.result)).bytes??0),0);
      const active=Number(db.prepare("SELECT count(*) n FROM jobs WHERE status IN ('queued','running')").get()?.n);
      const fs=await statfs(root);
      if(count>=40||bytes+exportBytes+active*128*1024**2+content.length>maxStorage||fs.bavail*fs.bsize<512*1024**2)return reply.code(409).send({error:'Storage limit reached.'});
      const kind=detect(content);await writeFile(path,content,{mode:0o600,flag:'wx'});
      const info=await probe(path,kind);db.prepare('INSERT INTO assets VALUES(?,?,?,?,?,?)').run(id,uid,name,JSON.stringify(info),content.length,Date.now());
      return reply.code(201).send(asset(db.prepare('SELECT * FROM assets WHERE id=?').get(id)!));
    }catch{await rm(path,{force:true});return reply.code(400).send({error:'Media could not be validated. Use a supported file with valid dimensions and duration.'})}finally{uploadBusy=false}
  });
  app.delete('/api/assets/:id',async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;const id=idSchema.parse((req.params as {id:string}).id);
    const row=db.prepare('SELECT * FROM assets WHERE id=? AND user_id=?').get(id,uid);if(!row)return reply.code(404).send({error:'Not found.'});
    if(db.prepare('SELECT content FROM drafts WHERE user_id=?').all(uid).some(x=>(JSON.parse(String(x.content)) as {clips:RenderInput['clips']}).clips.some(c=>c.assetId===id)))return reply.code(409).send({error:'Asset is referenced by a saved draft. Delete the draft first.'});
    if(db.prepare("SELECT input FROM jobs WHERE user_id=? AND status IN ('queued','running')").all(uid).some(x=>(JSON.parse(String(x.input)) as RenderInput).clips.some(c=>c.assetId===id)))return reply.code(409).send({error:'Asset is in use.'});
    db.prepare('DELETE FROM assets WHERE id=?').run(id);await rm(join(assetsDir,id),{force:true});return {ok:true};
  });
  let busy=false,closing=false;
  async function pump(){
    if(busy||closing)return;const row=db.prepare("SELECT * FROM jobs WHERE status='queued' ORDER BY created LIMIT 1").get() as Row|undefined;if(!row)return;
    busy=true;const id=String(row.id),input=JSON.parse(row.input) as RenderInput,dir=join(jobsDir,id);
    db.prepare("UPDATE jobs SET status='running',stage='Starting',progress=1 WHERE id=?").run(id);
    try{
      const media=new Map<string,{path:string;info:MediaInfo}>();
      for(const c of input.clips){const a=db.prepare('SELECT info FROM assets WHERE id=? AND user_id=?').get(c.assetId,row.user_id);if(!a)throw new Error('Missing source.');media.set(c.assetId,{path:join(assetsDir,c.assetId),info:JSON.parse(String(a.info))})}
      const result=await render(dir,input,media,(stage,n)=>db.prepare('UPDATE jobs SET stage=?,progress=? WHERE id=?').run(stage,n,id));
      db.prepare("UPDATE jobs SET status='completed',stage='Verified export',progress=100,result=? WHERE id=?").run(JSON.stringify(result),id);
    }catch(e){const stage=String(db.prepare('SELECT stage FROM jobs WHERE id=?').get(id)?.stage??'Unknown');const detail=e instanceof Error?e.message:'Unknown error';console.error('Render job '+id+' failed at '+stage+': '+detail.replaceAll(root,'[private-dir]').replace(/[^\x20-\x7E]/g,' ').slice(0,550));await rm(dir,{recursive:true,force:true});const msg=e instanceof Error&&e.message.startsWith('Narration exceeds timeline')?e.message:'Media processing failed. Verify the source media, caption length and server codec availability.';db.prepare("UPDATE jobs SET status='failed',stage='Render failed',error=? WHERE id=?").run(msg,id)}
    finally{busy=false;void pump()}
  }
  app.get('/api/jobs',async(req,reply)=>{const uid=auth(req,reply);if(!uid)return;return db.prepare('SELECT * FROM jobs WHERE user_id=? ORDER BY created DESC LIMIT 100').all(uid).map(job)});
  app.post('/api/jobs',{config:{rateLimit:{max:12,timeWindow:'1 minute'}}},async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;if(!mediaReady)return reply.code(503).send({error:'Media backend unavailable.'});
    const input=renderSchema.parse(req.body);
    if(input.narration.trim()&&(!ttsReady||!/^([\x20-\x7E\n\r\t])+$/.test(input.narration)))return reply.code(400).send({error:'Offline voiceover unavailable or text is not supported English ASCII.'});
    try{makeSrt(input.captions,input.clips.reduce((s,c)=>s+c.duration,0))}catch{return reply.code(400).send({error:'Too much caption text for the chosen duration.'})}
    for(const c of input.clips){const a=db.prepare('SELECT info FROM assets WHERE id=? AND user_id=?').get(c.assetId,uid);if(!a)return reply.code(404).send({error:'Asset not found.'});const info=JSON.parse(String(a.info)) as MediaInfo;if(info.kind==='video'&&c.start+c.duration>info.duration+0.05||info.kind==='image'&&c.start!==0)return reply.code(400).send({error:'Clip exceeds source duration or starts outside an image.'})}
    const fs=await statfs(root);const n=Number(db.prepare("SELECT count(*) n FROM jobs WHERE status IN ('queued','running')").get()?.n),mine=Number(db.prepare('SELECT count(*) n FROM jobs WHERE user_id=?').get(uid)?.n),all=Number(db.prepare('SELECT count(*) n FROM jobs').get()?.n);
    const assetBytes=Number(db.prepare('SELECT coalesce(sum(bytes),0) n FROM assets').get()?.n);
    const exportBytes=db.prepare("SELECT result FROM jobs WHERE status='completed'").all().reduce((s,r)=>s+Number(JSON.parse(String(r.result)).bytes??0),0);
    if(n>=4||mine>=20||all>=100||assetBytes+exportBytes+(n+1)*128*1024**2>maxStorage||fs.bavail*fs.bsize<Math.max(512*1024**2,(n+1)*256*1024**2))return reply.code(409).send({error:'Queue or storage limit reached; delete old exports or wait.'});
    const id=randomUUID();db.prepare("INSERT INTO jobs VALUES(?,?,?,'queued','Waiting for renderer',0,?,NULL,NULL)").run(id,uid,JSON.stringify(input),Date.now());
    const row=job(db.prepare('SELECT * FROM jobs WHERE id=?').get(id)!);void pump();return reply.code(202).send(row);
  });
  app.delete('/api/jobs/:id',async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;const id=idSchema.parse((req.params as {id:string}).id);
    const row=db.prepare('SELECT status FROM jobs WHERE id=? AND user_id=?').get(id,uid);if(!row)return reply.code(404).send({error:'Not found.'});if(row.status==='running')return reply.code(409).send({error:'Running render cannot be deleted.'});
    db.prepare('DELETE FROM jobs WHERE id=?').run(id);await rm(join(jobsDir,id),{recursive:true,force:true});return {ok:true};
  });
  app.post('/api/jobs/:id/socialhub-draft',{config:{rateLimit:{max:8,timeWindow:'1 minute'}}},async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;if(!sharedOrigin)return reply.code(409).send({error:'SocialHub integration is not configured.'});
    const {id}=z.object({id:idSchema}).parse(req.params);
    const data=z.object({platform:z.enum(['Instagram','YouTube','Facebook','Twitter','Telegram','TikTok','LinkedIn','Pinterest','Threads','Reddit','WhatsApp','Discord']),caption:z.string().trim().min(1).max(5000),confirm:z.literal(true)}).strict().parse(req.body);
    const row=db.prepare("SELECT result FROM jobs WHERE id=? AND user_id=? AND status='completed'").get(id,uid) as Row|undefined;
    if(!row)return reply.code(404).send({error:'Verified export not found.'});
    const manifest=JSON.parse(row.result);if(manifest.bytes>8*1024*1024)return reply.code(413).send({error:'SocialHub draft limit is 8 MiB. Download the original or render a shorter video.'});
    try{
      const video=await readFile(join(jobsDir,id,'video.mp4'));
      const r=await (config.socialRequest??fetch)(new URL('/api/factory/import',sharedOrigin),{method:'POST',redirect:'error',headers:{cookie:'socialhub_session='+req.cookies.socialhub_session,'origin':config.origin,'x-socialhub-request':'1','content-type':'application/json'},body:JSON.stringify({jobId:id,platform:data.platform,caption:data.caption,sha256:manifest.sha256,duration:manifest.duration,video:video.toString('base64')}),signal:AbortSignal.timeout(15000)});
      const payload=await r.json().catch(()=>({error:'SocialHub import failed.'}));if(!r.ok)return reply.code(r.status>=400&&r.status<500?r.status:502).send({error:'SocialHub draft import rejected (HTTP '+r.status+').'});
      const receipt=z.object({id:z.string(),mediaId:z.string(),status:z.literal('private-draft'),alreadyImported:z.boolean().optional()}).parse(payload);
      return reply.code(r.status===201?201:200).send(receipt);
    }catch{return reply.code(502).send({error:'Draft handoff could not be verified. Retry safely.'});}
  });
  app.get('/api/jobs/:id/:file',async(req,reply)=>{
    const uid=auth(req,reply);if(!uid)return;const {id,file}=z.object({id:idSchema,file:z.enum(['video.mp4','poster.jpg','contact-sheet.jpg','manifest.json','captions.srt'])}).parse(req.params);
    if(!db.prepare("SELECT id FROM jobs WHERE id=? AND user_id=? AND status='completed'").get(id,uid))return reply.code(404).send({error:'Not found.'});
    const path=join(jobsDir,id,file);if(!existsSync(path))return reply.code(404).send({error:'Not found.'});const size=statSync(path).size;
    const mime={'video.mp4':'video/mp4','poster.jpg':'image/jpeg','contact-sheet.jpg':'image/jpeg','manifest.json':'application/json','captions.srt':'application/octet-stream'}[file];reply.type(mime).header('Accept-Ranges','bytes');
    if(file==='captions.srt'||file==='manifest.json')reply.header('Content-Disposition','attachment; filename="'+file+'"');
    const range=req.headers.range;if(range){const m=/^bytes=(\d+)-(\d*)$/.exec(range);const begin=m?Number(m[1]):-1,end=m?(m[2]?Math.min(Number(m[2]),size-1):size-1):-1;if(!Number.isSafeInteger(begin)||!Number.isSafeInteger(end)||begin<0||begin>=size||end<begin)return reply.code(416).header('Content-Range','bytes */'+size).send();return reply.code(206).header('Content-Range',`bytes ${begin}-${end}/${size}`).header('Content-Length',end-begin+1).send(createReadStream(path,{start:begin,end}));}
    return reply.header('Content-Length',size).send(createReadStream(path));
  });
  app.get('/',async(_req,reply)=>{const path=join(dist,'index.html');return existsSync(path)?reply.type('text/html').header('Cache-Control','no-cache').send(createReadStream(path)):reply.code(503).send('Run npm run build first.')});
  app.get('/assets/:filename',async(req,reply)=>{const {filename}=req.params as {filename:string};if(!/^[a-zA-Z0-9_-]+\.(js|css)$/.test(filename))return reply.code(404).send();const path=join(dist,'assets',filename);if(!existsSync(path))return reply.code(404).send();return reply.type(filename.endsWith('.js')?'application/javascript':'text/css').header('Cache-Control','public, max-age=31536000, immutable').send(createReadStream(path))});
  app.get('/art/:filename',async(req,reply)=>{const {filename}=req.params as {filename:string};if(!['space.webp','city.webp','forest.webp','mind.webp'].includes(filename))return reply.code(404).send();const path=join(dist,'art',filename);if(!existsSync(path))return reply.code(404).send();return reply.type('image/webp').send(createReadStream(path))});
  app.addHook('onClose',async()=>{closing=true;while(busy)await new Promise(r=>setTimeout(r,200));db.close()});
  return app;
}
