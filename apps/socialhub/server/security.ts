import {randomBytes,createHash,createCipheriv,createDecipheriv,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export const randomToken=()=>randomBytes(32).toString('base64url');
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
export async function passwordHash(password:string){
 const salt=randomBytes(16).toString('hex');
 const key=await derive(password,salt,64) as Buffer;
 return salt+':'+key.toString('hex');
}
export async function verifyPassword(password:string,stored:string){
 const [salt,hash]=stored.split(':');if(!salt||!hash)return false;
 const key=await derive(password,salt,64) as Buffer;
 const bytes=Buffer.from(hash,'hex');return bytes.length===key.length&&timingSafeEqual(key,bytes);
}
export function vault(key:Buffer){
 if(key.length!==32)throw new Error('TOKEN_VAULT_KEY must decode to 32 bytes');
 return {
  encrypt(value:unknown,aad:string){const iv=randomBytes(12);const c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(aad));const b=Buffer.concat([c.update(JSON.stringify(value)),c.final()]);return [iv,c.getAuthTag(),b].map(v=>v.toString('base64url')).join('.');},
  decrypt<T>(value:string,aad:string):T{const [iv,tag,data]=value.split('.').map(x=>Buffer.from(x,'base64url'));const d=createDecipheriv('aes-256-gcm',key,iv);d.setAAD(Buffer.from(aad));d.setAuthTag(tag);return JSON.parse(Buffer.concat([d.update(data),d.final()]).toString('utf8'));}
 };
}
