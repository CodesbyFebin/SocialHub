import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import {randomUUID,createHash,randomBytes} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync,chmodSync,readdirSync,createReadStream} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {z} from 'zod';
import {openDb} from './db.ts';
import {attachUltimate} from './ultimate.ts';
import {attachPipeline} from './pipeline.ts';
import {digest,randomToken,passwordHash,verifyPassword,vault} from './security.ts';
import {connectorService,providerMeta,ProviderError} from './connectors.ts';
import type {Token,Identity} from './connectors.ts';
import {EventBus} from './events.ts';
import {ConnectionService} from './connections.ts';
import {providerContext} from './providers/index.ts';
import {OAuthEngine} from './oauth2.ts';
import {PublishQueue} from './queue.ts';
import {WebhookService} from './webhooks.ts';
import {ApiKeyService} from './apikeys.ts';
import {MediaService,validMedia as validateMediaBytes} from './media.ts';
import {attachV1} from './v1.ts';
import {buildOpenApi} from './openapi.ts';
import {startWorker,type WorkerHandle} from './worker.ts';
import {attachMfa,mfaEnabled,createMfaChallenge} from './mfa-routes.ts';
import {SarvamSpeech} from './sarvam.ts';
import {attachAccount} from './account-routes.ts';
import {createMailer} from './mail.ts';
import {persistSchema,initialState,credentials,registerSchema,platforms} from '../shared/schema.ts';
import type {Platform} from '../shared/schema.ts';
type User={id:string;email:string;name:string;password_hash:string|null;google_sub:string|null};
type Connection={provider:Platform;external_id:string;label:string;encrypted:string;paused:number;checked_at:number};
const SESSION='socialhub_session';
const SESSION_MS=7*86400000;
const safeParse=<T>(schema:z.ZodType<T>,value:unknown):T=>{const r=schema.safeParse(value);if(!r.success)throw Object.assign(new Error('Invalid request'),{statusCode:400});return r.data;};
function keyFor(env:NodeJS.ProcessEnv,dbPath:string){
 if(env.TOKEN_VAULT_KEY)return Buffer.from(env.TOKEN_VAULT_KEY,'base64');
 if(env.NODE_ENV==='production')throw new Error('TOKEN_VAULT_KEY required in production');
 if(dbPath===':memory:')return randomBytes(32);
 const path=resolve(dirname(dbPath),'vault.key');mkdirSync(dirname(path),{recursive:true,mode:0o700});
 if(!existsSync(path))writeFileSync(path,randomBytes(32),{mode:0o600,flag:'wx'});
 return readFileSync(path);
}
export async function createApp(opts:{env?:NodeJS.ProcessEnv;dbPath?:string;key?:Buffer;fetcher?:typeof fetch;serveStatic?:boolean;distDir?:string;pipelineIntervalMs?:number;worker?:boolean;workerIntervalMs?:number;providerEndpoints?:Record<string,string>;backoffBaseMs?:number}={}){
 const env=opts.env??process.env;
 const dbPath=opts.dbPath??env.DATABASE_PATH??resolve('data/socialhub.sqlite');
 const origin=new URL(env.PUBLIC_ORIGIN??'http://localhost:3000').origin;
 const production=env.NODE_ENV==='production';
 if(production&&(!env.PUBLIC_ORIGIN||!origin.startsWith('https://')))throw new Error('HTTPS PUBLIC_ORIGIN required in production');
 const db=openDb(dbPath);if(dbPath!==':memory:')chmodSync(dbPath,0o600);
 const vaultKey=opts.key??keyFor(env,dbPath);
 const cryptoVault=vault(vaultKey);
 const connector=connectorService(env,opts.fetcher);
 const app=Fastify({logger:false,bodyLimit:1_250_000,trustProxy:env.TRUST_PROXY==='1'?(_address:string,hop:number)=>hop===0:false});
 await app.register(cookie);
 await app.register(helmet,{contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'","data:","blob:"],mediaSrc:["'self'","blob:"],connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],formAction:["'self'"],upgradeInsecureRequests:production?[]:null}},strictTransportSecurity:production?{maxAge:31536000,includeSubDomains:false}:false});
 await app.register(rateLimit,{max:150,timeWindow:'1 minute'});
 app.addHook('onClose',async()=>{db.close()});
 function userFor(req:any):User{
  const raw=req.cookies?.[SESSION];
  const user=typeof raw==='string'?db.prepare('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.hash=? AND s.expires_at>?').get(digest(raw),Date.now()) as User|undefined:undefined;
  if(!user)throw Object.assign(new Error('Sign in required'),{statusCode:401});
  return user;
 }
 function createdSession(reply:any,user:User){
  const token=randomToken();db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),user.id,Date.now()+SESSION_MS);
  reply.setCookie(SESSION,token,{path:'/',httpOnly:true,secure:production,sameSite:'lax',maxAge:SESSION_MS/1000});return {id:user.id,email:user.email,name:user.name};
 }
 function addUser(email:string,name:string,pw:string|null,sub:string|null):User{
  const id=randomUUID();const user={id,email,name,password_hash:pw,google_sub:sub};
  db.exec('BEGIN IMMEDIATE');try{
   db.prepare('INSERT INTO users(id,email,name,password_hash,google_sub,created_at) VALUES(?,?,?,?,?,?)').run(id,email,name,pw,sub,Date.now());
   const handle=email.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,80)||'you';
   db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run(id,0,JSON.stringify(initialState(name,handle)),Date.now());db.exec('COMMIT');return user;
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 function event(user:User,kind:string,detail:string,provider?:Platform){db.prepare('INSERT INTO events VALUES(?,?,?,?,?,?)').run(randomUUID(),user.id,kind,provider??null,detail.slice(0,500),Date.now());}
 function getConn(user:User,p:Platform){return db.prepare('SELECT * FROM connections WHERE user_id=? AND provider=?').get(user.id,p) as Connection|undefined}
 function storeConn(user:User,p:Platform,identity:Identity,token:Token,paused=0){
  const encrypted=cryptoVault.encrypt(token,user.id+':'+p);
  db.prepare('INSERT INTO connections VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id,provider) DO UPDATE SET external_id=excluded.external_id,label=excluded.label,encrypted=excluded.encrypted,paused=excluded.paused,checked_at=excluded.checked_at').run(user.id,p,identity.id,identity.label,encrypted,paused,Date.now());
 }
 function summary(user:User){return platforms.map(p=>{const row=getConn(user,p);return {provider:p,configured:connector.configured(p),oauthAvailable:p==='Twitter'?connector.xReady():p==='YouTube'?connector.oauthReady():false,...providerMeta[p],connection:row?{id:row.external_id,label:row.label,paused:!!row.paused,checkedAt:row.checked_at}:null};});}
 async function tokenFor(user:User,p:Platform,row:Connection){
  let token=cryptoVault.decrypt<Token>(row.encrypted,user.id+':'+p);
  if((p==='YouTube'||p==='Twitter')&&token.expiresAt&&token.expiresAt<Date.now()+60000){
   token=p==='Twitter'?await connector.refreshX(token):await connector.refresh(token);storeConn(user,p,{id:row.external_id,label:row.label},token,row.paused);
  }return token;
 }
 app.addHook('onRequest',async(req,reply)=>{
  if(req.url.startsWith('/api/')){
   reply.header('Cache-Control','no-store').header('X-Robots-Tag','noindex, nofollow');
   // Non-browser callers authenticate with a bearer key or the tick token; neither
   // carries an Origin header, and neither relies on ambient cookie auth (so CSRF
   // does not apply). Cookie-authenticated writes still require Origin + header.
   const bearerRequest=(typeof req.headers.authorization==='string'&&req.headers.authorization.toLowerCase().startsWith('bearer '))||typeof req.headers['x-socialhub-tick']==='string';
   if(!['GET','HEAD','OPTIONS'].includes(req.method)&&!bearerRequest){
    const allowed=new Set([origin,...(!production?['http://127.0.0.1:5173','http://localhost:5173','http://127.0.0.1:3000']:[])]);
    if(req.headers['x-socialhub-request']!=='1'||!req.headers.origin||!allowed.has(req.headers.origin))return reply.code(403).send({error:'Origin or request verification failed'});
   }
  }
 });
 app.setErrorHandler((err:any,_req,reply)=>{
  // A zod validation failure is the caller's mistake, not a server error.
  const isValidation=err?.name==='ZodError'||Array.isArray(err?.issues);
  const code=err instanceof ProviderError?err.status:isValidation?400:err.statusCode&&err.statusCode>=400&&err.statusCode<600?err.statusCode:500;
  reply.code(code).send({error:code===500?'Unexpected server error':err instanceof ProviderError?err.message:code===429?'Rate limit reached':err.message?.slice(0,200)||'Request failed'});
 });
 attachUltimate(app,db,req=>userFor(req).id);
 app.get('/api/health',async()=>({ok:true,version:'5.0.0',database:db.prepare('SELECT 1 AS ok').get()?.ok===1}));
 app.get('/api/config',async()=>({googleOAuth:connector.oauthReady(),registrationOpen:env.REGISTRATION_OPEN!=='false',registrationInviteRequired:Boolean(env.SOCIALHUB_REGISTRATION_KEY)}));
 app.post('/api/auth/register',{config:{rateLimit:{max:8,timeWindow:'1 minute'}}},async(req,reply)=>{
  if(env.REGISTRATION_OPEN==='false')return reply.code(403).send({error:'Registration closed'});
  const {email,name,password,invite}=safeParse(registerSchema.extend({invite:z.string().max(256).optional()}),req.body);
  if(env.SOCIALHUB_REGISTRATION_KEY && (!invite || digest(invite)!==digest(env.SOCIALHUB_REGISTRATION_KEY)))return reply.code(403).send({error:'Registration invitation required.'});
  if(db.prepare('SELECT id FROM users WHERE email=?').get(email))return reply.code(409).send({error:'Account already exists'});
  const pw=await passwordHash(password);
  let user:User;try{user=addUser(email,name,pw,null)}catch{return reply.code(409).send({error:'Account already exists'});}
  event(user,'account.created','Local account created');
  return reply.code(201).send(createdSession(reply,user));
 });
 const pipeline=attachPipeline(app,db,{userId:req=>userFor(req).id,decrypt:(encrypted,owner)=>cryptoVault.decrypt<Token>(encrypted,owner),send:connector.sendTelegram,enabled:env.TELEGRAM_SCHEDULER_ENABLED==='true',intervalMs:opts.pipelineIntervalMs});
 // ---- v5 service graph: providers -> connections -> queue -> webhooks -> API
 const providerCtx=providerContext({env,fetch:opts.fetcher,endpoints:opts.providerEndpoints});
 const domainEvents=new EventBus(db);
 const connectionStore=new ConnectionService(db,cryptoVault,providerCtx);
 const mediaStore=new MediaService(db,vaultKey,origin);
 const webhookStore=new WebhookService({db,vault:cryptoVault,events:domainEvents,fetch:opts.fetcher,env});
 const keyStore=new ApiKeyService(db);
 const voice=new SarvamSpeech({apiKey:env.SARVAM_API_KEY,baseUrl:env.SARVAM_API_BASE,fetch:opts.fetcher});
 const oauthEngine=new OAuthEngine({db,env,origin,ctx:providerCtx,connections:connectionStore,events:domainEvents,production});
 const publishQueue=new PublishQueue({
  db,connections:connectionStore,events:domainEvents,ctx:providerCtx,
  loadMedia:(userId,mediaId)=>mediaStore.load(userId,mediaId),
  publicMediaUrl:(userId,mediaId)=>mediaStore.publicUrl(userId,mediaId),
  backoffBaseMs:opts.backoffBaseMs,
  ratePerMinute:{Twitter:Number(env.SOCIALHUB_RATE_TWITTER||15),LinkedIn:Number(env.SOCIALHUB_RATE_LINKEDIN||15),Instagram:Number(env.SOCIALHUB_RATE_INSTAGRAM||10),TikTok:Number(env.SOCIALHUB_RATE_TIKTOK||10)}
 });
 let scheduler:WorkerHandle|undefined;
 await attachV1(app,{
  db,env,origin,production,connections:connectionStore,oauth:oauthEngine,queue:publishQueue,
  webhooks:webhookStore,keys:keyStore,events:domainEvents,media:mediaStore,ctx:providerCtx,voice,
  sessionUser:req=>{try{return userFor(req)}catch{return null}},
  sessionToken:req=>{const raw=(req as any).cookies?.[SESSION];return typeof raw==='string'?raw:undefined},
  runTick:async()=>{if(scheduler)await scheduler.tick();else await publishQueue.tick({limit:10,concurrency:2})}
 });
 app.get('/api/v1/openapi.json',async(_req,reply)=>reply.header('Cache-Control','public, max-age=300').send(buildOpenApi(origin)));
 app.get('/api/v1/docs',async(_req,reply)=>reply.type('text/html; charset=utf-8').header('Cache-Control','no-store').send(apiDocsPage(origin)));
 scheduler=startWorker({
  queue:publishQueue,webhooks:webhookStore,
  intervalMs:opts.workerIntervalMs??Number(env.SOCIALHUB_WORKER_INTERVAL_MS||5000),
  enabled:opts.worker??env.SOCIALHUB_WORKER_ENABLED!=='false',
  onError:error=>{if(env.NODE_ENV!=='test')console.error('[worker]',error instanceof Error?error.message:error)}
 });
 app.addHook('preClose',async()=>{await scheduler?.stop()});

 const dummy=await passwordHash(randomToken());
 app.post('/api/auth/login',{config:{rateLimit:{max:8,timeWindow:'1 minute'}}},async(req,reply)=>{
  const {email,password}=safeParse(credentials,req.body);
  const user=db.prepare('SELECT * FROM users WHERE email=?').get(email) as User|undefined;
  const valid=await verifyPassword(password,user?.password_hash??dummy);
  if(!valid||!user?.password_hash)return reply.code(401).send({error:'Invalid credentials'});
  if(mfaEnabled(db,user.id)){
   // Password is correct but the session is not issued yet: the second factor is owed.
   return reply.code(200).send({mfa_required:true,challenge:createMfaChallenge(db,user.id)});
  }
  const old=req.cookies[SESSION];if(old)db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(old));
  return createdSession(reply,user);
 });
 attachMfa(app,{db,vault:cryptoVault,userFor:req=>userFor(req),createdSession:(reply,user)=>createdSession(reply,user as User),production});
 attachAccount(app,{db,mailer:createMailer(env,opts.fetcher),origin,userFor:req=>userFor(req)});
 app.get('/api/auth/me',async req=>{const {id,email,name}=userFor(req);const row=db.prepare('SELECT email_verified FROM users WHERE id=?').get(id) as {email_verified:number}|undefined;return {id,email,name,mfaEnabled:mfaEnabled(db,id),emailVerified:Boolean(row?.email_verified)};});
 app.post('/api/auth/logout',async(req,reply)=>{if(req.cookies[SESSION])db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(req.cookies[SESSION]!));reply.clearCookie(SESSION,{path:'/'});return {ok:true};});
 app.get('/api/state',async(req)=>{const u=userFor(req);const r=db.prepare('SELECT revision,state,updated_at FROM workspaces WHERE user_id=?').get(u.id) as any;return {revision:r.revision,state:persistSchema.parse(JSON.parse(r.state)),updatedAt:r.updated_at};});
 app.put('/api/state',async(req,reply)=>{
  const u=userFor(req);const {revision,state}=safeParse(z.object({revision:z.number().int().nonnegative(),state:persistSchema}).strict(),req.body);
  // All IDs in this document are private workspace objects, never provider authority.
  // Provider tokens, delivery status and account ownership are independent server tables.
  const mediaRefs=[...state.userPosts.flatMap(p=>[p.image,p.videoSrc]),...state.userStories.map(s=>s.image),state.profile.cover].filter((s):s is string=>!!s&&s.startsWith('media-'));
  for(const id of new Set(mediaRefs))if(!db.prepare('SELECT id FROM media WHERE id=? AND user_id=?').get(id,u.id))return reply.code(400).send({error:'Unknown or inaccessible media'});
  const result=db.prepare('UPDATE workspaces SET state=?,revision=revision+1,updated_at=? WHERE user_id=? AND revision=?').run(JSON.stringify(state),Date.now(),u.id,revision);
  if(!result.changes)return reply.code(409).send({error:'Workspace changed in another tab. Export changes before reloading.'});return {revision:revision+1};
 });
 app.get('/api/export',async(req,reply)=>{
  const u=userFor(req);const row=db.prepare('SELECT state,revision FROM workspaces WHERE user_id=?').get(u.id) as any;
  reply.header('content-disposition','attachment; filename="socialhub-export.json"');return {account:{email:u.email,name:u.name},state:JSON.parse(row.state),revision:row.revision,connections:summary(u),pipeline:pipeline.list(u.id),events:db.prepare('SELECT kind,provider,detail,created_at FROM events WHERE user_id=? ORDER BY created_at DESC LIMIT 500').all(u.id),media:db.prepare('SELECT id,mime,length(bytes) AS size FROM media WHERE user_id=?').all(u.id)};
 });
 app.delete('/api/account',async(req,reply)=>{const u=userFor(req);const {confirm}=safeParse(z.object({confirm:z.literal('DELETE MY ACCOUNT')}),req.body);void confirm;db.prepare('DELETE FROM users WHERE id=?').run(u.id);reply.clearCookie(SESSION,{path:'/'});return {ok:true};});
 app.get('/api/connections',async req=>summary(userFor(req)));
 app.post('/api/connections/:provider/token',{config:{rateLimit:{max:12,timeWindow:'1 minute'}}},async(req)=>{
  const u=userFor(req);const p=safeParse(z.enum(platforms),(req.params as any).provider);if(p==='YouTube')throw new ProviderError(400,'Use Google consent for YouTube');if(providerMeta[p].mode==='planned')throw new ProviderError(501,'Platform connector is not implemented');
  const {token}=safeParse(z.object({token:z.string().trim().min(16).max(4096)}).strict(),req.body);
  const t={access:token};const identity=await connector.identify(p,t);storeConn(u,p,identity,t);event(u,'connection.verified','Provider returned account identity',p);return summary(u);
 });
 app.post('/api/connections/:provider/check',async req=>{
  const u=userFor(req);const p=safeParse(z.enum(platforms),(req.params as any).provider);const row=getConn(u,p);if(!row||row.paused)throw new ProviderError(409,'Connect and enable this account first');
  const token=await tokenFor(u,p,row);const identity=await connector.identify(p,token);
  if(identity.id!==row.external_id)throw new ProviderError(409,'Account identity changed; reconnect');storeConn(u,p,identity,token);event(u,'connection.checked','Identity confirmed by provider',p);return summary(u);
 });
 app.patch('/api/connections/:provider',async req=>{
  const u=userFor(req);const p=safeParse(z.enum(platforms),(req.params as any).provider);const {paused}=safeParse(z.object({paused:z.boolean()}).strict(),req.body);
  if(!db.prepare('UPDATE connections SET paused=? WHERE user_id=? AND provider=?').run(paused?1:0,u.id,p).changes)throw new ProviderError(404,'Connection not found');event(u,paused?'connection.paused':'connection.enabled','Local connector setting changed',p);return summary(u);
 });
 app.delete('/api/connections/:provider',async req=>{const u=userFor(req);const p=safeParse(z.enum(platforms),(req.params as any).provider);db.prepare('DELETE FROM connections WHERE user_id=? AND provider=?').run(u.id,p);if(p==='Telegram')db.prepare("UPDATE pipeline_jobs SET stage='blocked',detail='Approved bot disconnected',updated_at=? WHERE user_id=? AND stage='scheduled' AND mode='telegram'").run(Date.now(),u.id);event(u,'connection.removed','Credential removed locally; revoke at provider if needed',p);return summary(u);});
 app.post('/api/connections/Telegram/send',{config:{rateLimit:{max:10,timeWindow:'1 minute'}}},async req=>{
  const u=userFor(req);const row=getConn(u,'Telegram');if(!row||row.paused)throw new ProviderError(409,'Telegram bot not enabled');
  const {chatId,text,confirm}=safeParse(z.object({chatId:z.string().regex(/^(-?\d{1,24}|@[A-Za-z0-9_]{5,32})$/),text:z.string().trim().min(1).max(4096),confirm:z.literal(true)}).strict(),req.body);void confirm;
  const receipt=await connector.sendTelegram(await tokenFor(u,'Telegram',row),chatId,text);event(u,'telegram.sent','Provider message ID '+receipt.messageId,'Telegram');return receipt;
 });
 app.get('/api/events',async req=>db.prepare('SELECT kind,provider,detail,created_at AS createdAt FROM events WHERE user_id=? ORDER BY created_at DESC LIMIT 50').all(userFor(req).id));
 app.post('/api/oauth/google/start',{config:{rateLimit:{max:8,timeWindow:'1 minute'}}},async(req,reply)=>{
  const {purpose}=safeParse(z.object({purpose:z.enum(['login','youtube'])}).strict(),req.body);
  const user=purpose==='youtube'?userFor(req):null;
  const state=randomToken();const verifier=randomToken()+randomToken();const nonce=randomToken();
  const url=connector.authorize(origin,state,createHash('sha256').update(verifier).digest('base64url'),purpose==='login');
  db.prepare('DELETE FROM oauth_states WHERE expires_at<=?').run(Date.now());
  db.prepare('INSERT INTO oauth_states VALUES(?,?,?,?,?,?)').run(digest(state),purpose,user?.id??null,digest(nonce+(user?req.cookies[SESSION]:'')),verifier,Date.now()+600000);
  reply.setCookie('socialhub_oauth',nonce,{path:'/api/oauth/google/callback',httpOnly:true,secure:production,sameSite:'lax',maxAge:600});return {url};
 });
 app.get('/api/oauth/google/callback',async(req,reply)=>{
  const q=req.query as any;const nonce=req.cookies.socialhub_oauth;reply.clearCookie('socialhub_oauth',{path:'/api/oauth/google/callback'});
  if(typeof q.state!=='string'||!nonce)return reply.redirect('/?oauth=failed');
  const row=db.prepare("SELECT * FROM oauth_states WHERE hash=? AND provider IN ('login','youtube') AND expires_at>?").get(digest(q.state),Date.now()) as any;
  if(!row||digest(nonce+(row.user_id?req.cookies[SESSION]:''))!==row.session_hash)return reply.redirect('/?oauth=failed');
  db.prepare('DELETE FROM oauth_states WHERE hash=?').run(digest(q.state));
  if(q.error||typeof q.code!=='string')return reply.redirect('/?oauth=cancelled');
  try{
   const token=await connector.exchange(origin,q.code,row.verifier);
   if(row.provider==='youtube'){
    const u=userFor(req);if(u.id!==row.user_id)throw new Error('Owner mismatch');
    const identity=await connector.identify('YouTube',token);storeConn(u,'YouTube',identity,token);event(u,'connection.verified','YouTube channel identity returned','YouTube');
   }else{
    const identity=await connector.googleUser(token);let u=db.prepare('SELECT * FROM users WHERE google_sub=?').get(identity.sub) as User|undefined;
    if(!u){if(db.prepare('SELECT id FROM users WHERE email=?').get(identity.email.toLowerCase()))return reply.redirect('/?oauth=existing');if(env.REGISTRATION_OPEN==='false')return reply.redirect('/?oauth=closed');u=addUser(identity.email.toLowerCase(),(identity.name||identity.email.split('@')[0]).slice(0,80),null,identity.sub);}
    const old=req.cookies[SESSION];if(old)db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(old));createdSession(reply,u);
   }
   return reply.redirect('/?oauth=success');
  }catch{return reply.redirect('/?oauth=failed');}
 });
 app.post('/api/oauth/x/start',{config:{rateLimit:{max:8,timeWindow:'1 minute'}}},async(req,reply)=>{
  const u=userFor(req);const state=randomToken(),verifier=randomToken()+randomToken(),nonce=randomToken();
  const url=connector.authorizeX(origin,state,createHash('sha256').update(verifier).digest('base64url'));
  db.prepare('DELETE FROM oauth_states WHERE expires_at<=?').run(Date.now());
  db.prepare('INSERT INTO oauth_states VALUES(?,?,?,?,?,?)').run(digest(state),'twitter',u.id,digest(nonce+req.cookies[SESSION]),verifier,Date.now()+600000);
  reply.setCookie('socialhub_x_oauth',nonce,{path:'/api/oauth/x/callback',httpOnly:true,secure:production,sameSite:'lax',maxAge:600});return {url};
 });
 app.get('/api/oauth/x/callback',async(req,reply)=>{
  const q=req.query as any,nonce=req.cookies.socialhub_x_oauth;reply.clearCookie('socialhub_x_oauth',{path:'/api/oauth/x/callback'});
  if(typeof q.state!=='string'||!nonce)return reply.redirect('/?oauth=failed');
  const row=db.prepare('SELECT * FROM oauth_states WHERE hash=? AND provider=? AND expires_at>?').get(digest(q.state),'twitter',Date.now()) as any;
  if(!row||digest(nonce+req.cookies[SESSION])!==row.session_hash)return reply.redirect('/?oauth=failed');
  db.prepare('DELETE FROM oauth_states WHERE hash=?').run(digest(q.state));
  if(q.error||typeof q.code!=='string')return reply.redirect('/?oauth=cancelled');
  try{const u=userFor(req);if(u.id!==row.user_id)throw new Error('Owner mismatch');const token=await connector.exchangeX(origin,q.code,row.verifier);const id=await connector.identify('Twitter',token);storeConn(u,'Twitter',id,token);event(u,'connection.verified','X account identity returned','Twitter');return reply.redirect('/?oauth=success');}catch{return reply.redirect('/?oauth=failed');}
 });
 app.post('/api/media',{bodyLimit:12_000_000,config:{rateLimit:{max:20,timeWindow:'1 minute'}}},async(req,reply)=>{
  const u=userFor(req);const {mime,data}=safeParse(z.object({mime:z.enum(['image/jpeg','image/png','image/webp','video/mp4','video/webm']),data:z.string().max(11_200_000).regex(/^[A-Za-z0-9+/]+={0,2}$/)}).strict(),req.body);
  const b=Buffer.from(data,'base64');if(b.length<16||b.length>8*1024*1024||!validMedia(mime,b))return reply.code(400).send({error:'Unsupported or invalid media; maximum 8 MiB'});
  const used=Number((db.prepare('SELECT coalesce(sum(length(bytes)),0) AS size FROM media WHERE user_id=?').get(u.id) as any).size);
  if(used+b.length>64*1024*1024)return reply.code(413).send({error:'Workspace media quota exceeded'});
  const id='media-'+randomUUID();db.prepare('INSERT INTO media VALUES(?,?,?,?,?)').run(id,u.id,mime,b,Date.now());return reply.code(201).send({id,mime});
 });
 app.post('/api/factory/import',{bodyLimit:12_000_000,config:{rateLimit:{max:12,timeWindow:'1 minute'}}},async(req,reply)=>{
  const u=userFor(req);
  const data=safeParse(z.object({jobId:z.string().uuid(),platform:z.enum(platforms),caption:z.string().trim().min(1).max(5000),sha256:z.string().regex(/^[a-f0-9]{64}$/),duration:z.number().positive().max(91),video:z.string().max(11_200_000).regex(/^[A-Za-z0-9+/]+={0,2}$/)}).strict(),req.body);
  const b=Buffer.from(data.video,'base64');
  if(b.length<16||b.length>8*1024*1024||!validMedia('video/mp4',b)||createHash('sha256').update(b).digest('hex')!==data.sha256)return reply.code(400).send({error:'Invalid verified MP4 or exceeds 8 MiB'});
  const postId='factory-'+data.jobId+'-'+data.platform;
  const stateRow=db.prepare('SELECT state,revision FROM workspaces WHERE user_id=?').get(u.id) as any;
  const state=persistSchema.parse(JSON.parse(stateRow.state));
  const existing=state.userPosts.find(p=>p.id===postId);if(existing)return {id:postId,mediaId:existing.videoSrc,alreadyImported:true,status:'private-draft'};
  if(state.userPosts.length>=250)return reply.code(409).send({error:'Workspace draft limit reached'});
  const used=Number((db.prepare('SELECT coalesce(sum(length(bytes)),0) AS size FROM media WHERE user_id=?').get(u.id) as any).size);
  if(used+b.length>64*1024*1024)return reply.code(413).send({error:'Workspace media quota exceeded'});
  const mediaId='media-'+randomUUID();
  state.userPosts.unshift({id:postId,author:state.profile.name,handle:state.profile.handle,platform:data.platform,time:new Date().toISOString(),caption:data.caption,videoSrc:mediaId,video:true,duration:Math.round(data.duration)+'s',category:'Factory',likes:0,shares:0,views:'0',comments:[],mine:true});
  const checked=persistSchema.parse(state);
  db.exec('BEGIN IMMEDIATE');try{
   db.prepare('INSERT INTO media VALUES(?,?,?,?,?)').run(mediaId,u.id,'video/mp4',b,Date.now());
   const changed=db.prepare('UPDATE workspaces SET state=?,revision=revision+1,updated_at=? WHERE user_id=? AND revision=?').run(JSON.stringify(checked),Date.now(),u.id,stateRow.revision);
   if(!changed.changes)throw new Error('Concurrent workspace change');
   db.exec('COMMIT');
  }catch{db.exec('ROLLBACK');return reply.code(409).send({error:'Draft import failed. Reload workspace and retry.'});}
  event(u,'factory.draft.imported','Imported verified local video as private draft',data.platform);
  return reply.code(201).send({id:postId,mediaId,status:'private-draft'});
 });
 app.get('/api/media/:id',async(req,reply)=>{
  const u=userFor(req);const row=db.prepare('SELECT mime,bytes FROM media WHERE id=? AND user_id=?').get((req.params as any).id,u.id) as any;
  if(!row)return reply.code(404).send({error:'Media not found'});
  const bytes=Buffer.from(row.bytes);reply.type(row.mime).header('Accept-Ranges','bytes');
  const range=req.headers.range;
  if(range){const m=/^bytes=(\d+)-(\d*)$/.exec(range);if(!m)return reply.code(416).header('Content-Range','bytes */'+bytes.length).send();const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),bytes.length-1):bytes.length-1;if(start>=bytes.length||end<start)return reply.code(416).header('Content-Range','bytes */'+bytes.length).send();return reply.code(206).header('Content-Range',`bytes ${start}-${end}/${bytes.length}`).send(bytes.subarray(start,end+1));}
  return reply.send(bytes);
 });
 if(opts.serveStatic!==false&&existsSync(resolve(opts.distDir??'dist','index.html'))){
  const root=resolve(opts.distDir??'dist');
  const assetNames=new Set(readdirSync(resolve(root,'assets'),{withFileTypes:true}).filter(e=>e.isFile()).map(e=>e.name));
  const mimes:Record<string,string>={js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',jpg:'image/jpeg'};
  app.get('/assets/:name',async(req,reply)=>{const name=(req.params as any).name;if(typeof name!=='string'||!assetNames.has(name))return reply.code(404).send({error:'Not found'});const ext=name.split('.').pop()||'';return reply.type(mimes[ext]||'application/octet-stream').header('Cache-Control','public, max-age=31536000, immutable').send(createReadStream(resolve(root,'assets',name)));});
  const html=(_req:any,reply:any)=>reply.type('text/html; charset=utf-8').header('Cache-Control','no-store').header('X-Robots-Tag','noindex, nofollow').send(createReadStream(resolve(root,'index.html')));
  app.get('/',html);app.get('/post/:id',html);
  const ultimateRoot=resolve(root,'ultimate');
  if(existsSync(resolve(ultimateRoot,'index.html'))){
   const names=new Set(readdirSync(resolve(ultimateRoot,'assets'),{withFileTypes:true}).filter(e=>e.isFile()).map(e=>e.name));
   app.get('/ultimate',async(_req,reply)=>reply.redirect('/ultimate/'));
   app.get('/ultimate/',async(req,reply)=>{
    try{userFor(req)}catch{return reply.redirect('/')}
    return reply.type('text/html; charset=utf-8').header('Cache-Control','no-store').header('X-Robots-Tag','noindex, nofollow').send(createReadStream(resolve(ultimateRoot,'index.html')));
   });
   app.get('/ultimate/assets/:name',async(req,reply)=>{
    const name=(req.params as any).name;
    if(!names.has(name))return reply.code(404).send({error:'Not found'});
    return reply.type(mimes[name.split('.').pop()||'']||'application/octet-stream').header('Cache-Control','public, max-age=31536000, immutable').send(createReadStream(resolve(ultimateRoot,'assets',name)));
   });
  }

  for(const [name,mime] of Object.entries({'manifest.webmanifest':'application/manifest+json','sw.js':'text/javascript','icon.svg':'image/svg+xml'}))app.get('/'+name,async(_req,reply)=>reply.type(mime).header('Cache-Control','no-cache').send(createReadStream(resolve(root,name))));

 }
 Object.assign(app,{services:{connections:connectionStore,queue:publishQueue,webhooks:webhookStore,keys:keyStore,events:domainEvents,media:mediaStore,oauth:oauthEngine,worker:()=>scheduler}});
 return app;
}
export const validMedia=validateMediaBytes;

/** Minimal, dependency-free API reference page (CSP-safe: no CDN). */
function apiDocsPage(origin:string){
 const spec=buildOpenApi(origin) as any;
 const rows=Object.entries(spec.paths).flatMap(([path,methods])=>Object.entries(methods as Record<string,any>).map(([method,op]:[string,any])=>`<tr><td><code>${method.toUpperCase()}</code></td><td><code>${path}</code></td><td>${op.summary??''}</td></tr>`)).join('');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SocialHub API v1</title><style>body{font:15px/1.6 system-ui,sans-serif;margin:0;padding:32px;background:#0b0b0f;color:#e7e7ea}h1{font-size:26px;margin:0 0 4px}p{color:#a1a1aa}table{border-collapse:collapse;width:100%;margin-top:24px}td,th{border-bottom:1px solid #27272a;padding:8px;text-align:left;vertical-align:top}code{background:#18181b;padding:2px 6px;border-radius:6px;font-size:13px}th{color:#a1a1aa;font-weight:600}</style></head><body><h1>SocialHub API v1</h1><p>OpenAPI 3.1 document: <a href="/api/v1/openapi.json" style="color:#f9a8d4">/api/v1/openapi.json</a> · Auth: session cookie or <code>Authorization: Bearer shk_…</code></p><table><thead><tr><th>Method</th><th>Path</th><th>Purpose</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
}
