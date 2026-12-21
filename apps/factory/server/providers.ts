import {z} from 'zod';
import {openAsBlob} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {command,hash} from './media.ts';

export const videoPlatforms=['youtube','instagram','facebook','x','telegram','tiktok','linkedin','pinterest','threads','discord'] as const;
export const speechVoices=['shubh'] as const;
export const voiceSchema=z.discriminatedUnion('engine',[
 z.object({engine:z.literal('silent')}).strict(),
 z.object({engine:z.literal('flite'),text:z.string().trim().min(1).max(1500).regex(/^[\x20-\x7e\n\r\t]+$/),speaker:z.enum(['slt','rms','awb','kal','kal16'])}).strict(),
 z.object({engine:z.literal('sarvam'),text:z.string().trim().min(1).max(1500),speaker:z.enum(speechVoices),consent:z.literal(true)}).strict(),
]);
export type Voice=z.infer<typeof voiceSchema>;
export async function sarvamNarration(text:string,speaker:string,key:string,path:string){
 if(!key)throw new Error('Sarvam is not configured.');
 const r=await fetch('https://api.sarvam.ai/text-to-speech',{method:'POST',redirect:'error',headers:{'api-subscription-key':key,'content-type':'application/json'},body:JSON.stringify({text,language_code:'ml-IN',model:'bulbul:v3',speaker,output_audio_codec:'wav',speech_sample_rate:24000}),signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw new Error('Sarvam rejected the request (HTTP '+r.status+').');
 const data=z.object({request_id:z.string().min(1).max(200),audios:z.array(z.string().min(16).max(16*1024*1024)).length(1)}).parse(await r.json());
 const bytes=Buffer.from(data.audios[0],'base64');
 if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw new Error('Invalid Sarvam WAV.');
 await writeFile(path,bytes,{mode:0o600,flag:'wx'});
 const p=JSON.parse(await command('ffprobe',['-v','error','-f','wav','-protocol_whitelist','file,pipe','-show_entries','stream=codec_type:format=duration','-of','json',path],{timeout:15000}));
 const seconds=Number(p.format?.duration);
 if(!p.streams?.some((s:{codec_type:string})=>s.codec_type==='audio')||!Number.isFinite(seconds)||seconds<=0||seconds>90)throw new Error('Sarvam narration has invalid duration.');
 return {engine:'sarvam',model:'bulbul:v3',language:'ml-IN',speaker,requestId:data.request_id,duration:seconds,sha256:await hash(path)};
}
export const publishSchema=z.object({platform:z.enum(videoPlatforms),title:z.string().trim().min(1).max(100),description:z.string().trim().max(2000),scheduled:z.iso.datetime().optional(),madeForKids:z.boolean(),syntheticMedia:z.boolean(),confirm:z.literal(true)}).strict().refine(p=>!p.scheduled||(Date.parse(p.scheduled)>Date.now()+60_000&&Date.parse(p.scheduled)<Date.now()+365*86400_000),'Schedule must be 1 minute to 365 days in the future');
export type PublishInput=z.infer<typeof publishSchema>;
const providerId=z.string().min(1).max(200);
export async function submitUpload(key:string,profile:string,id:string,path:string,input:PublishInput){
 const form=new FormData();
 form.set('video',await openAsBlob(path,{type:'video/mp4'}),'video.mp4');form.set('user',profile);form.append('platform[]',input.platform);form.set('title',input.title);form.set('description',input.description);form.set('async_upload','true');form.set('request_id',id);form.set('external_id',id);
 if(input.scheduled)form.set('scheduled_date',input.scheduled);
 if(input.platform==='youtube')form.set('selfDeclaredMadeForKids',String(input.madeForKids));
 form.set('is_ai_generated',String(input.syntheticMedia));
 const r=await fetch('https://api.upload-post.com/api/upload',{method:'POST',redirect:'error',headers:{Authorization:'Apikey '+key,'Idempotency-Key':id},body:form,signal:AbortSignal.timeout(180000)});
 if(!r.ok)throw new Error('Upload request not confirmed (HTTP '+r.status+').');
 const result=z.object({request_id:providerId.optional(),job_id:providerId.optional()}).parse(await r.json());
 if(result.request_id!==id&&!result.job_id)throw new Error('Provider receipt not verified.');
 return {requestId:result.request_id??id,jobId:result.job_id??null};
}
export async function checkUpload(key:string,id:string,jobId:string|null,platform:string){
 const url=new URL('https://api.upload-post.com/api/uploadposts/status');url.searchParams.set(jobId?'job_id':'request_id',jobId??id);
 const r=await fetch(url,{headers:{Authorization:'Apikey '+key},redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw new Error('Provider status unavailable.');
 const data=z.object({request_id:providerId.optional(),job_id:providerId.optional(),external_id:providerId.nullish(),status:z.string().max(50),results:z.array(z.object({platform:z.string(),success:z.boolean().optional(),status:z.string().optional(),skipped:z.boolean().optional(),fallback_to_inbox:z.boolean().optional(),platform_post_id:z.union([z.string(),z.number()]).nullish(),post_url:z.string().nullish()})).max(30).optional()}).parse(await r.json());
 if(data.external_id!==id&&!(jobId?data.job_id===jobId:data.request_id===id))throw new Error('Provider status does not match upload.');
 const x=data.results?.find(x=>x.platform===platform);
 const urlResult=x?.post_url&&/^https:\/\//i.test(x.post_url)?x.post_url.slice(0,1000):null;
 let status='accepted';
 if(x?.fallback_to_inbox)status='manual-draft';
 else if(x?.skipped||x?.status==='failed'||(data.status==='completed'&&x?.success===false))status='failed';
 else if(data.status==='completed'&&x?.success===true&&urlResult)status='published';
 else if(data.status==='completed'&&x?.success===true)status='provider-success-unverified-url';
 else if(['failed','rejected','withdrawn','expired'].includes(data.status))status='failed';
 return {status,providerStatus:data.status,postUrl:urlResult,platformPostId:x?.platform_post_id==null?null:String(x.platform_post_id).slice(0,200),checkedAt:new Date().toISOString()};
}
