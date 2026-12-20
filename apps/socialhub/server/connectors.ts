import {z} from 'zod';
import {platforms,type Platform} from '../shared/schema.ts';
export type Token={access:string;refresh?:string;expiresAt?:number;scope?:string};
export type Identity={id:string;label:string};
export class ProviderError extends Error{status:number;constructor(status:number,message='Provider request failed'){super(message);this.status=status}}
type Fetcher=typeof fetch;
async function jsonRequest(url:string,init:RequestInit={},fetcher:Fetcher=fetch){
 let res:Response;
 try{res=await fetcher(url,{...init,redirect:'error',signal:AbortSignal.timeout(12000)});}catch{throw new ProviderError(502,'Provider unavailable');}
 let data:any;
 try{data=await res.json()}catch{throw new ProviderError(502,'Invalid provider response')}
 if(!res.ok||data?.error||data?.ok===false)throw new ProviderError(res.status===401||res.status===403?403:res.status===429?429:502,'Provider rejected the request; check credentials, scope or quota');
 return data;
}
const bearer=(access:string)=>({Authorization:'Bearer '+access});
const identity=(id:unknown,label:unknown):Identity=>{
 if(typeof id!=='string'&&typeof id!=='number')throw new ProviderError(502,'Missing provider identity');
 if(typeof label!=='string'||!label.trim())throw new ProviderError(502,'Missing provider account name');
 return {id:String(id).slice(0,160),label:label.slice(0,160)};
};
const implementedMeta={
 Instagram:{mode:'token',capabilities:['Validate professional account identity'],note:'Requires an authorized Instagram professional-account access token and app permissions. No publishing or inbox implemented.'},
 YouTube:{mode:'oauth',capabilities:['Read owned channel identity'],note:'Google consent with youtube.readonly. No video upload or external publishing.'},
 Facebook:{mode:'token',capabilities:['Validate user or Page identity'],note:'Requires a Meta-issued access token; no feed or personal inbox access.'},
 Twitter:{mode:'token',capabilities:['Validate authenticated X account identity'],note:'Use X OAuth when configured, or an authorized user-context token. X API access and permissions are required. No timeline or publishing implemented.'},
 Telegram:{mode:'bot',capabilities:['Validate bot identity','Send text to a chat the bot can access'],note:'Official Bot API only; not a personal Telegram login.'}
};
const plannedMeta={mode:'planned',capabilities:['Private draft planning only'],note:'Connector not implemented. No external identity, feed or publishing access.'};
export const providerMeta=Object.fromEntries(platforms.map(p=>[p,implementedMeta[p as keyof typeof implementedMeta]??plannedMeta])) as Record<Platform,{mode:string;capabilities:string[];note:string}>;
export function connectorService(env:NodeJS.ProcessEnv,fetcher:Fetcher=fetch){
 const metaVersion=env.META_GRAPH_VERSION;
 const igVersion=env.INSTAGRAM_GRAPH_VERSION;
 const version=(v:string|undefined)=>{if(!v||!/^v\d+\.\d+$/.test(v))throw new ProviderError(503,'Set a supported Graph API version first');return v;};
 async function telegram(token:string,method:'getMe'|'sendMessage',payload?:object){
  if(!/^\d+:[A-Za-z0-9_-]{20,200}$/.test(token))throw new ProviderError(400,'Enter a valid bot token');
  return (await jsonRequest('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload||{})},fetcher)).result;
 }
 async function identify(provider:Platform,token:Token):Promise<Identity>{
  const access=token.access;
  if(provider==='Telegram'){const r=await telegram(access,'getMe');return identity(r?.id,r?.username?'@'+r.username:r?.first_name);}
  if(provider==='YouTube'){const r=await jsonRequest('https://youtube.googleapis.com/youtube/v3/channels?part=snippet&mine=true',{headers:bearer(access)},fetcher);const ch=r.items?.[0];if(!ch)throw new ProviderError(422,'No owned YouTube channel found');return identity(ch.id,ch.snippet?.title);}
  if(provider==='Facebook'){const r=await jsonRequest('https://graph.facebook.com/'+version(metaVersion)+'/me?fields=id,name',{headers:bearer(access)},fetcher);return identity(r.id,r.name);}
  if(provider==='Instagram'){const r=await jsonRequest('https://graph.instagram.com/'+version(igVersion)+'/me?fields=user_id,username',{headers:bearer(access)},fetcher);return identity(r.user_id??r.id,r.username?'@'+r.username:undefined);}
  if(provider!=='Twitter')throw new ProviderError(501,'Platform connector is not implemented');
  const r=await jsonRequest('https://api.x.com/2/users/me',{headers:bearer(access)},fetcher);return identity(r.data?.id,r.data?.username?'@'+r.data.username:undefined);
 }
 async function sendTelegram(token:Token,chatId:string,text:string){
  const r=await telegram(token.access,'sendMessage',{chat_id:chatId,text});
  if(!Number.isInteger(r?.message_id))throw new ProviderError(502,'Provider did not return a message acknowledgement');
  return {messageId:String(r.message_id),chatId:String(r.chat?.id??chatId)};
 }
 const oauthReady=()=>!!env.GOOGLE_CLIENT_ID&&!!env.GOOGLE_CLIENT_SECRET;
 const redirectUri=(origin:string)=>origin+'/api/oauth/google/callback';
 function authorize(origin:string,state:string,challenge:string,login:boolean){
  if(!oauthReady())throw new ProviderError(503,'Google OAuth has not been configured');
  const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  const params={client_id:env.GOOGLE_CLIENT_ID!,redirect_uri:redirectUri(origin),response_type:'code',scope:login?'openid email profile':'https://www.googleapis.com/auth/youtube.readonly',state,code_challenge:challenge,code_challenge_method:'S256',access_type:'offline',prompt:'consent'};
  u.search=new URLSearchParams(params).toString();return u.toString();
 }
 async function exchange(origin:string,code:string,verifier:string):Promise<Token>{
  return tokenRequest({code,code_verifier:verifier,redirect_uri:redirectUri(origin),grant_type:'authorization_code'});
 }
 async function tokenRequest(args:Record<string,string>):Promise<Token>{
  if(!oauthReady())throw new ProviderError(503,'Google OAuth unavailable');
  const r=await jsonRequest('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...args,client_id:env.GOOGLE_CLIENT_ID!,client_secret:env.GOOGLE_CLIENT_SECRET!})},fetcher);
  if(typeof r.access_token!=='string')throw new ProviderError(502,'Missing access token');
  return {access:r.access_token,refresh:r.refresh_token,scope:r.scope,expiresAt:Date.now()+Number(r.expires_in||3600)*1000};
 }
 async function refresh(token:Token):Promise<Token>{
  if(!token.refresh)throw new ProviderError(403,'Google authorization expired; reconnect');
  const next=await tokenRequest({refresh_token:token.refresh,grant_type:'refresh_token'});
  return {...next,refresh:next.refresh||token.refresh};
 }
 async function googleUser(token:Token){
  const r=await jsonRequest('https://openidconnect.googleapis.com/v1/userinfo',{headers:bearer(token.access)},fetcher);
  return z.object({sub:z.string().min(1).max(200),email:z.email().max(254),email_verified:z.literal(true),name:z.string().max(160).optional()}).parse(r);
 }
 async function revokeGoogle(token:Token){await jsonRequest('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:token.refresh||token.access})},fetcher).catch(e=>{throw e});}
 const xReady=()=>!!env.X_CLIENT_ID&&!!env.X_CLIENT_SECRET;
 function authorizeX(origin:string,state:string,challenge:string){
  if(!xReady())throw new ProviderError(503,'X OAuth is not configured');
  const u=new URL('https://x.com/i/oauth2/authorize');
  u.search=new URLSearchParams({client_id:env.X_CLIENT_ID!,redirect_uri:origin+'/api/oauth/x/callback',response_type:'code',scope:'tweet.read users.read offline.access',state,code_challenge:challenge,code_challenge_method:'S256'}).toString();return u.toString();
 }
 async function xToken(args:Record<string,string>):Promise<Token>{
  if(!xReady())throw new ProviderError(503,'X OAuth unavailable');
  const secret=Buffer.from(env.X_CLIENT_ID!+':'+env.X_CLIENT_SECRET!).toString('base64');
  const r=await jsonRequest('https://api.x.com/2/oauth2/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',Authorization:'Basic '+secret},body:new URLSearchParams(args)},fetcher);
  if(typeof r.access_token!=='string')throw new ProviderError(502,'Missing X access token');
  return {access:r.access_token,refresh:r.refresh_token,scope:r.scope,expiresAt:Date.now()+Number(r.expires_in||7200)*1000};
 }
 const exchangeX=(origin:string,code:string,verifier:string)=>xToken({code,code_verifier:verifier,redirect_uri:origin+'/api/oauth/x/callback',grant_type:'authorization_code'});
 async function refreshX(token:Token):Promise<Token>{if(!token.refresh)throw new ProviderError(403,'X authorization expired; reconnect');const next=await xToken({refresh_token:token.refresh,grant_type:'refresh_token'});return {...next,refresh:next.refresh||token.refresh};}
 return {identify,sendTelegram,oauthReady,authorize,exchange,refresh,googleUser,revokeGoogle,xReady,authorizeX,exchangeX,refreshX,configured:(p:Platform)=>p==='YouTube'?oauthReady():p==='Facebook'?!!metaVersion:p==='Instagram'?!!igVersion:p==='Twitter'||p==='Telegram'};
}
