// All imported content is untrusted; no provider/connection credentials or fabricated receipts.
import {z} from 'zod';
export const operationsPlatforms=['Instagram','YouTube','Facebook','X','TikTok','LinkedIn','Pinterest','Threads','Reddit','WhatsApp Business','Telegram','Discord','Bluesky','Mastodon','Google Business Profile','WordPress'] as const;
export const opsCollections=['ops_brands','ops_characters','ops_drafts','ops_inbox','ops_metrics','ops_assets','ops_rules','ops_requests'] as const;
export type OpsCollection=typeof opsCollections[number];
export const opsFields={ops_brands:'id',ops_characters:'id',ops_drafts:'id',ops_inbox:'id',ops_metrics:'id',ops_assets:'id',ops_rules:'id',ops_requests:'id'} as const;
const id=z.string().regex(/^[A-Za-z0-9_.:-]{1,160}$/);
const txt=(max:number,min=0)=>z.string().trim().min(min).max(max);
const day=z.iso.date();
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const url=z.url({protocol:/^https$/}).max(1200).or(z.literal(''));
const platform=z.enum(operationsPlatforms);
const number=z.number().finite().min(0).max(1e12);
const base={id,brandId:id};
export const captionLimits:Record<typeof operationsPlatforms[number],number>={Instagram:2200,YouTube:5000,Facebook:2000,X:280,TikTok:2200,LinkedIn:3000,Pinterest:500,Threads:500,Reddit:300,'WhatsApp Business':1024,Telegram:4096,Discord:2000,Bluesky:300,Mastodon:500,'Google Business Profile':1500,WordPress:10000};
// Local planning limits, not claims about every provider's current publishing endpoint.
export const brandSchema=z.object({id,name:txt(100,1),voice:txt(500),language:txt(60),audience:txt(300),pillars:txt(500),color:z.string().regex(/^#[a-fA-F0-9]{6}$/),cadence:txt(120),channels:z.array(platform).max(16)}).strict();
export const characterSchema=z.object({...base,name:txt(100,1),personality:txt(600),wardrobe:txt(600),voice:txt(120),catchphrase:txt(300),relationships:txt(600),continuity:txt(700),channel:platform,language:txt(60),color:z.string().regex(/^#[a-fA-F0-9]{6}$/)}).strict();
export const draftSchema=z.object({...base,title:txt(150,1),caption:txt(10000,1),platform,status:z.enum(['draft','review','approved','scheduled','manual-posted']),date:day,time,pillar:txt(100),language:txt(60),cta:txt(300),alt:txt(500),firstComment:txt(500),link:url,owner:txt(100),campaign:txt(100),notes:txt(1000),characterId:id.or(z.literal('')),source:z.enum(['user','template','feed-import','agent-approved','rule','clip'])}).strict()
.superRefine((v,ctx)=>{if(v.caption.length>captionLimits[v.platform])ctx.addIssue({code:'custom',path:['caption'],message:'Caption exceeds workspace platform limit'});});
const inboxSchema=z.object({...base,platform,author:txt(100,1),text:txt(4000,1),sourceUrl:url,receivedAt:day,priority:z.enum(['normal','high']),assignee:txt(100),status:z.enum(['open','drafted','resolved']),reply:txt(2000),source:z.literal('user-import')}).strict();
const metricsSchema=z.object({...base,platform,title:txt(150,1),date:day,postUrl:url,views:number,watchHours:number,retention:z.number().finite().min(0).max(100),shares:number,saves:number,comments:number,followers:number,clicks:number,revenue:number,currency:z.enum(['INR','USD','EUR','GBP','AED']),source:z.literal('user-import')}).strict();
const assetSchema=z.object({...base,name:txt(150,1),type:z.enum(['video','audio','image','template','other']),language:txt(60),rights:z.enum(['unknown','owned','licensed','model-release']),expiry:day.or(z.literal('')),reference:url,notes:txt(700)}).strict();
const ruleSchema=z.object({...base,name:txt(100,1),keyword:txt(100,1),reply:txt(1500,1),enabled:z.boolean()}).strict();
const proposalSchema=z.discriminatedUnion('tool',[
 z.object({tool:z.literal('create_draft'),draft:draftSchema}).strict(),
 z.object({tool:z.literal('schedule_draft'),draftId:id,date:day,time}).strict(),
 z.object({tool:z.literal('draft_reply'),inboxId:id,reply:txt(2000,1)}).strict(),
]);
export const requestSchema=z.object({...base,proposal:proposalSchema,status:z.literal('pending'),createdAt:z.iso.datetime()}).strict();
export const schemas={ops_brands:brandSchema,ops_characters:characterSchema,ops_drafts:draftSchema,ops_inbox:inboxSchema,ops_metrics:metricsSchema,ops_assets:assetSchema,ops_rules:ruleSchema,ops_requests:requestSchema};
export function isOpsCollection(c:string):c is OpsCollection{return (opsCollections as readonly string[]).includes(c);}
export function validateOps(c:OpsCollection,raw:unknown):Record<string,any>{
 const result=schemas[c].safeParse(raw);if(!result.success)throw Error(result.error.issues.map(x=>x.path.join('.')+': '+x.message).join('; ').slice(0,500));
 const v=result.data;
 if(c==='ops_requests'&&v&&'proposal' in v&&v.proposal.tool==='create_draft'&&v.proposal.draft.brandId!==v.brandId)throw Error('Proposal brand does not match.');
 return v;
}
export function brandReference(c:OpsCollection,v:Record<string,any>){return c==='ops_brands'?null:String(v.brandId);}
// An approved action is resolved from an existing owner-scoped proposal and current records.
export function resolveProposal(request:Record<string,any>,lookup:(collection:OpsCollection,id:string)=>Record<string,any>|undefined){
 if(request.status!=='pending')throw Error('Proposal has already been decided.');
 const p=request.proposal;
 if(p.tool==='create_draft'){
  const value=validateOps('ops_drafts',{...p.draft,id:request.id,brandId:request.brandId,status:'draft',source:'agent-approved'});
  return {collection:'ops_drafts' as const,id:value.id,value};
 }
 if(p.tool==='schedule_draft'){
  const v=lookup('ops_drafts',p.draftId);
  if(!v||v.brandId!==request.brandId||v.status!=='approved')throw Error('Only an approved draft in this brand can be scheduled.');
  const value=validateOps('ops_drafts',{...v,date:p.date,time:p.time,status:'scheduled'});
  return {collection:'ops_drafts' as const,id:value.id,value};
 }
 if(p.tool==='draft_reply'){
  const v=lookup('ops_inbox',p.inboxId);
  if(!v||v.brandId!==request.brandId||v.status==='resolved')throw Error('Reply target is unavailable or resolved.');
  const value=validateOps('ops_inbox',{...v,reply:p.reply,status:'drafted'});
  return {collection:'ops_inbox' as const,id:value.id,value};
 }
 throw Error('Unsupported proposal.');
}
export function metricTotals(rows:Record<string,any>[]){
 const total={views:0,watchHours:0,shares:0,saves:0,comments:0,followers:0,clicks:0,weightedRetention:0};
 const revenue:Record<string,number>={};
 for(const r of rows){for(const k of ['views','watchHours','shares','saves','comments','followers','clicks'] as const)total[k]+=r[k];total.weightedRetention+=r.views*r.retention;revenue[r.currency]=(revenue[r.currency]??0)+r.revenue;}
 return {...total,retention:total.views?total.weightedRetention/total.views:null,revenue};
}
export function rankTranscript(text:string){
 const lines=text.split(/\n+/).map(s=>s.trim()).filter(Boolean).slice(0,500);
 // Only explicit timestamps are time evidence. Rank text using a transparent length/keywords heuristic.
 return lines.map((line,i)=>{
  const m=/^\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.+)$/.exec(line);
  const seconds=m&&Number(m[2])<60?Number(m[1])*60+Number(m[2])+Number('0.'+(m[3]??'0')):null;
  const body=m?m[4]:line,words=body.match(/[\p{L}\p{N}]+/gu)?.length??0;
  const score=Math.min(100,Math.round((Math.min(words,22)/22)*60+(/[?!]/.test(body)?20:0)+(/\b(how|why|proof|result|first|tip)\b/i.test(body)?20:0)));
  return {index:i,text:body,seconds,score};
 }).sort((a,b)=>b.score-a.score||a.index-b.index);
}

// Approval is invalidated by content edits. Scheduled is only the private editorial state.
export function assertOpsMutation(collection:OpsCollection,value:Record<string,any>,old?:Record<string,any>){
 if(collection!=='ops_drafts')return;
 if(!old){if(value.status!=='draft')throw Error('New editorial drafts must start as draft.');return;}
 const before={...old},after={...value};delete before.status;delete after.status;
 const changed=JSON.stringify(before)!==JSON.stringify(after);
 if(changed&&value.status!=='draft')throw Error('Content changes require a new review.');
 const transitions:Record<string,string[]>={draft:['draft','review'],review:['review','draft','approved'],approved:['approved','draft','scheduled'],scheduled:['scheduled','draft','approved','manual-posted'],'manual-posted':['manual-posted','draft']};
 if(!transitions[old.status]?.includes(value.status))throw Error('Invalid editorial approval transition.');
}
// RFC4180-style, bounded CSV parser: quoted commas, newlines and double quotes.
export function parseEditorialCsv(text:string){
 if(text.length>256000)throw Error('CSV exceeds 256 KB');
 const result:string[][]=[];let row:string[]=[],field='',quoted=false,afterQuote=false;
 function push(){row.push(field);field='';afterQuote=false;}
 function end(){push();if(row.some(s=>s.trim()))result.push(row);row=[];if(result.length>501)throw Error('CSV exceeds 500 data rows');}
 for(let i=0;i<text.length;i++){
  const ch=text[i];if(quoted){if(ch==='"'&&text[i+1]==='"'){field+='"';i++;}else if(ch==='"'){quoted=false;afterQuote=true;}else field+=ch;continue;}
  if(ch==='\r'&&text[i+1]==='\n'){i++;end();continue;}
  if(ch==='\n'||ch==='\r'){end();continue;}
  if(ch===','){push();continue;}
  if(afterQuote)throw Error('Unexpected character after closing quote');
  if(ch==='"'){if(field)throw Error('Unexpected quote');quoted=true;}else field+=ch;
 }
 if(quoted)throw Error('Unclosed CSV quote');if(field||row.length)end();
 const header=result.shift()?.map(s=>s.trim().replace(/^\uFEFF/,''));if(!header||header.join(',')!=='title,caption,platform,date,time')throw Error('Expected header title,caption,platform,date,time');
 return result.map((r,i)=>{if(r.length!==5)throw Error('Invalid column count on row '+(i+2));return Object.fromEntries(header.map((k,j)=>[k,r[j].trim()]));});
}
