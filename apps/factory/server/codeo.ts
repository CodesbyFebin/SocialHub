import {z} from 'zod';
import {sceneProgram,type SceneProgram} from './code2video.ts';

const ownerPattern='[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?';
const repositoryPattern='[A-Za-z0-9_.-]{1,100}';
const urlPattern=new RegExp('^https://github\\.com/('+ownerPattern+')/('+repositoryPattern+')/?$','i');
export function parseRepository(input:string){
 const match=urlPattern.exec(input.trim());
 if(!match)throw new Error('Enter an HTTPS GitHub repository root URL, not a file, branch, or other host.');
 const owner=match[1],repo=match[2].replace(/\.git$/i,'');
 if(!repo||repo==='.'||repo==='..')throw new Error('Invalid repository name.');
 return {owner,repo,url:'https://github.com/'+owner+'/'+repo};
}
const safeText=(s:string,n:number)=>s.replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const int=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const metaSchema=z.object({full_name:z.string().max(150),name:z.string().max(100),description:z.string().max(5000).nullable(),private:z.literal(false),default_branch:z.string().max(255),stargazers_count:int,forks_count:int,open_issues_count:int,license:z.object({spdx_id:z.string().max(100).nullable()}).nullable(),topics:z.array(z.string().max(100)).max(100)});
const languagesSchema=z.record(z.string().min(1).max(100),int);
const contentsSchema=z.array(z.object({name:z.string().max(255),type:z.string().max(50)})).max(1000);
export type RepoSnapshot={url:string;fullName:string;description:string;defaultBranch:string;stars:number;forks:number;openIssues:number;license:string|null;topics:string[];languages:{name:string;bytes:number;percent:number}[];rootEntries:{name:string;type:string}[];scannedAt:number};
export function normalizeRepository(request:ReturnType<typeof parseRepository>,data:unknown,languages:unknown,contents:unknown,now=Date.now()):RepoSnapshot{
 const m=metaSchema.parse(data),l=languagesSchema.parse(languages),c=contentsSchema.parse(contents);
 if(m.full_name.toLowerCase()!==(request.owner+'/'+request.repo).toLowerCase())throw new Error('Repository identity mismatch.');
 const sorted=Object.entries(l).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const total=sorted.reduce((sum,x)=>sum+x[1],0);
 return {url:request.url,fullName:m.full_name,description:safeText(m.description??'',500),defaultBranch:safeText(m.default_branch,100),stars:m.stargazers_count,forks:m.forks_count,openIssues:m.open_issues_count,license:m.license?.spdx_id??null,topics:m.topics.map(x=>safeText(x,50)).filter(Boolean).slice(0,12),languages:sorted.slice(0,12).map(([name,bytes])=>({name:safeText(name,50),bytes,percent:total?Math.round(bytes/total*1000)/10:0})),rootEntries:c.map(x=>({name:safeText(x.name,100),type:safeText(x.type,25)})).filter(x=>x.name).slice(0,40),scannedAt:now};
}
export class RepositoryError extends Error {readonly status:number;constructor(status:number,message:string){super(message);this.status=status;}}
async function jsonEndpoint(path:string,publicFixtureToken?:string){
 // Build every URL from strict validated owner/repo segments, never from GitHub's
 // response URLs. Public-only; production uses no credentials. The CI token
 // is limited to the fixed public smoke-test fixture; redirects remain forbidden.
 const response=await fetch('https://api.github.com'+path,{headers:{'accept':'application/vnd.github+json','user-agent':'SocialHub-CODEO','x-github-api-version':'2022-11-28',...(publicFixtureToken?{authorization:'Bearer '+publicFixtureToken}:{})},redirect:'error',signal:AbortSignal.timeout(7000)});
 if(!response.ok){await response.body?.cancel();throw new RepositoryError(response.status===404?404:response.status===403||response.status===429?429:502,response.status===404?'Public repository not found.':response.status===403||response.status===429?'GitHub denied or rate-limited the public request.':'GitHub repository API unavailable.');}
 const limit=768*1024;
 if(Number(response.headers.get('content-length')||0)>limit){await response.body?.cancel();throw new RepositoryError(413,'Repository response exceeds the scanner limit.');}
 const reader=response.body?.getReader();if(!reader)throw new RepositoryError(502,'Empty GitHub response.');
 const chunks:Uint8Array[]=[];let bytes=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>limit){await reader.cancel();throw new RepositoryError(413,'Repository response exceeds the scanner limit.');}chunks.push(value);}}
 finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}
export async function scanPublicRepository(input:string,liveTestToken?:string):Promise<RepoSnapshot>{
 const request=parseRepository(input);
 const root='/repos/'+encodeURIComponent(request.owner)+'/'+encodeURIComponent(request.repo);
 const token=request.owner.toLowerCase()==='octocat'&&request.repo.toLowerCase()==='hello-world'?liveTestToken:undefined;
 try{
  const meta=await jsonEndpoint(root,token);
  const identity=metaSchema.parse(meta);
  if(identity.full_name.toLowerCase()!==(request.owner+'/'+request.repo).toLowerCase())throw new RepositoryError(502,'Repository identity mismatch.');
  const [langs,contents]=await Promise.all([jsonEndpoint(root+'/languages',token),jsonEndpoint(root+'/contents',token)]);
  return normalizeRepository(request,meta,langs,contents);
 }catch(e){if(e instanceof RepositoryError)throw e;throw new RepositoryError(502,'GitHub scan could not be verified. No substitute repository data was generated.');}
}
// Deterministic, evidence-grounded scene program. No inferred architecture,
// installation commands, performance benchmarks or fabricated metrics.
export function repositoryProgram(repo:RepoSnapshot,ratio:SceneProgram['ratio'],duration:30|60|90):SceneProgram{
 const clip=(title:string,body:string,theme:SceneProgram['scenes'][0]['theme'],layout:SceneProgram['scenes'][0]['layout'])=>({heading:safeText(title,32)||'Repository',body:safeText(body,150)||'No data reported.',seconds:duration/6,theme,layout,motion:'zoom' as const});
 const langs=repo.languages.slice(0,4).map(x=>x.name+' '+x.percent+'%').join(' | ');
 const root=repo.rootEntries.slice(0,6).map(x=>x.name+(x.type==='dir'?'/':'')).join(' | ');
 return sceneProgram.parse({title:safeText(repo.fullName,100)||'Repository showcase',ratio,scenes:[
  clip(repo.fullName,repo.description||'No description supplied by repository owner.','violet','title'),
  clip('Repository snapshot',`Stars: ${repo.stars} | Forks: ${repo.forks} | Open issues/PRs: ${repo.openIssues}`,'ocean','metric'),
  clip('Language composition',langs||'No language bytes reported by GitHub.','forest','metric'),
  clip('Root directory entries',root||'No entries reported.','amber','code'),
  clip('Project metadata',`Default branch: ${repo.defaultBranch||'not reported'} | License: ${repo.license||'not reported'}`,'ocean','card'),
  clip('Explore the source',repo.url,'violet','title')
 ]});
}
function stamp(x:number){const ms=Math.round(x*1000);return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(i=>String(i).padStart(2,'0')).join(':')+','+String(ms%1000).padStart(3,'0');}
export function storyboardSrt(program:SceneProgram){let time=0;return program.scenes.map((scene,i)=>{const start=time;time+=scene.seconds;return `${i+1}\n${stamp(start)} --> ${stamp(time)}\n${scene.heading}\n${scene.body.split('\n').filter(x=>x.trim()).join('\n')}\n`;}).join('\n');}
