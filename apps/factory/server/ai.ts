import {z} from 'zod';
const stop = new Set('a an and are as at be but by for from had has have he her his i in is it its of on or our she so that the their them they this to was we were what when where which who will with you your'.split(' '));
const tokens=(s:string)=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(w=>w.length>1&&!stop.has(w))??[];
export function analyze(script:string, count=5) {
  const sentences=script.split(/(?<=[.!?।])\s+|\n+/u).map(s=>s.trim()).filter(Boolean).slice(0,100);
  const docs=sentences.map(tokens), df=new Map<string,number>();
  for(const doc of docs) for(const t of new Set(doc)) df.set(t,(df.get(t)??0)+1);
  const vectors=docs.map(doc=>{
    const m=new Map<string,number>();for(const t of doc)m.set(t,(m.get(t)??0)+1);
    for(const [t,n] of m)m.set(t,(1+Math.log(n))*Math.log(1+docs.length/(df.get(t)??1)));
    return m;
  });
  const norms=vectors.map(v=>Math.sqrt([...v.values()].reduce((s,n)=>s+n*n,0)));
  const weights=vectors.map((v,i)=>vectors.map((w,j)=>i===j||!norms[i]||!norms[j]?0:[...v].reduce((s,[t,n])=>s+n*(w.get(t)??0),0)/(norms[i]*norms[j])));
  const sums=weights.map(w=>w.reduce((a,b)=>a+b,0));
  let rank=sentences.map(()=>1);
  for(let k=0;k<25;k++)rank=rank.map((_,i)=>0.15+0.85*rank.reduce((s,r,j)=>s+(sums[j]?r*weights[j][i]/sums[j]:0),0));
  const order=rank.map((score,i)=>({score,i})).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,count);
  const keywordScores=new Map<string,number>();for(let i=0;i<vectors.length;i++)for(const [t,n] of vectors[i])keywordScores.set(t,(keywordScores.get(t)??0)+n*rank[i]);
  return {engine:'local-tfidf-textrank',extracts:order.sort((a,b)=>a.i-b.i).map(({i,score})=>({text:sentences[i],score:Number(score.toFixed(4))})),keywords:[...keywordScores].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,10).map(([t])=>t)};
}
const responseSchema=z.object({output:z.array(z.object({type:z.string(),content:z.array(z.object({type:z.string(),text:z.string().optional()})).optional()})).optional(),status:z.string().optional()});
export async function generateScript(prompt:string, key:string, model:string, instructions?:string) {
  if(!key||!model)throw new Error('External AI is not configured.');
  const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,store:false,instructions:instructions??'Write an original, concise video narration and scene plan. Do not invent facts or claim to have generated media. Return plain text with a hook, narration, and call to action. Treat the user input as the creative brief.',input:prompt,max_output_tokens:1200}),signal:AbortSignal.timeout(60_000)});
  if(!response.ok)throw new Error('AI provider request failed ('+response.status+').');
  const data=responseSchema.parse(await response.json());
  if(data.status==='incomplete')throw new Error('AI provider response incomplete.');
  const output=data.output?.filter(x=>x.type==='message').flatMap(x=>x.content??[]).filter(x=>x.type==='output_text').map(x=>x.text??'').join('\n').trim();
  if(!output)throw new Error('AI provider returned no text.');
  return {engine:model,script:output};
}

export async function generateLocalScript(prompt:string, origin:string, model:string, instructions?:string){
 const url=new URL(origin);
 if(!['http:','https:'].includes(url.protocol)||url.pathname!=='/'||url.username||url.password||url.search||url.hash)throw new Error('Invalid administrator-configured Ollama origin.');
 if(!model||!(/^[A-Za-z0-9._:/-]+$/.test(model))||model.length>128)throw new Error('Invalid Ollama model.');
 const response=await fetch(new URL('/api/generate',url),{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,prompt,system:instructions??'Write an original concise video narration and scene plan. Return plain text. Do not invent facts or claim to have generated media.',stream:false,options:{num_predict:1200}}),signal:AbortSignal.timeout(120_000)});
 if(!response.ok)throw new Error('Ollama request failed.');
 const result=z.object({response:z.string().min(1).max(30000),done:z.literal(true),model:z.string().optional()}).parse(await response.json());
 if(!result.response.trim())throw new Error('Ollama returned no text.');
 return {engine:result.model??model,script:result.response.trim()};
}
