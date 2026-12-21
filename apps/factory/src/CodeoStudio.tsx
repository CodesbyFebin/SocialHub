import {useEffect,useMemo,useRef,useState} from 'react';
import {BookOpen,Code2,Download,Film,GitBranch,Layers,Plus,Save,Search,Trash2} from 'lucide-react';
type Ratio='vertical'|'landscape'|'square';
type Scene={heading:string;body:string;seconds:number;theme:'violet'|'ocean'|'forest'|'amber';layout?:'card'|'title'|'code'|'metric';motion?:'still'|'zoom'};
export type Program={title:string;ratio:Ratio;scenes:Scene[]};
type Source={url:string;fullName:string;description:string;defaultBranch:string;stars:number;forks:number;openIssues:number;license:string|null;languages:{name:string;bytes:number;percent:number}[];rootEntries:{name:string;type:string}[];scannedAt:number};
export type CodeoProject={id:string;program:Program;source:Source|null;revision:number;updated:number};
type Api=<T>(url:string,method?:string,body?:unknown)=>Promise<T>;
const templates:{label:string;program:Program}[]=[
 {label:'Code walkthrough',program:{title:'Explain a function',ratio:'vertical',scenes:[{heading:'The problem',body:'Describe what your function needs to do.',seconds:4,theme:'violet',layout:'title',motion:'zoom'},{heading:'Read the logic',body:'// Paste a short code excerpt here\n// Code is rendered as text only',seconds:5,theme:'ocean',layout:'code',motion:'still'},{heading:'Expected result',body:'Explain the observable output or test result.',seconds:4,theme:'forest',motion:'zoom'}]}},
 {label:'Product showcase',program:{title:'Project overview',ratio:'landscape',scenes:[{heading:'Meet the project',body:'Describe your project and its purpose.',seconds:5,theme:'violet',layout:'title',motion:'zoom'},{heading:'How it works',body:'Explain the actual architecture or workflow.',seconds:5,theme:'ocean',layout:'card',motion:'zoom'},{heading:'Evidence',body:'Enter measured results and their source.',seconds:5,theme:'forest',layout:'metric',motion:'still'}]}},
 {label:'Data explainer',program:{title:'A data story',ratio:'square',scenes:[{heading:'The question',body:'What do the data tell us?',seconds:4,theme:'amber',layout:'title',motion:'zoom'},{heading:'Measured data',body:'Insert your verified statistic and unit.',seconds:5,theme:'ocean',layout:'metric'},{heading:'Interpretation',body:'Explain the evidence and its limitations.',seconds:5,theme:'forest',motion:'zoom'}]}}
];
const serialize=(p:Program)=>JSON.stringify(p,null,2);
function parseEditor(code:string):Program|null{
 try{
  const p=JSON.parse(code) as Program;
  if(!p||typeof p.title!=='string'||!['vertical','landscape','square'].includes(p.ratio)||!Array.isArray(p.scenes)||p.scenes.length<1||p.scenes.length>8||!p.scenes.every(s=>s&&typeof s.heading==='string'&&typeof s.body==='string'&&typeof s.seconds==='number'&&Number.isFinite(s.seconds)&&s.seconds>=1&&s.seconds<=20&&['violet','ocean','forest','amber'].includes(s.theme))||p.scenes.reduce((n,s)=>n+s.seconds,0)>90)return null;
  return p;
 }catch{return null;}
}
export function CodeoStudio({api,base,code,setCode,externalBusy,rendererReady,onCompile,selected,setSelected}:{api:Api;base:string;code:string;setCode:(c:string)=>void;externalBusy:boolean;rendererReady:boolean;onCompile:()=>void;selected:CodeoProject|null;setSelected:(p:CodeoProject|null)=>void}){
 const [projects,setProjects]=useState<CodeoProject[]>([]);const mounted=useRef(true);
 const [url,setUrl]=useState(''),[duration,setDuration]=useState<30|60|90>(30),[ratio,setRatio]=useState<Ratio>('vertical');
 const [working,setWorking]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState('');
 const program=useMemo(()=>parseEditor(code),[code]);
 const total=program?.scenes.reduce((n,s)=>n+s.seconds,0)??0;
 const dirty=selected!==null&&serialize(selected.program)!==code;
 const busy=!!working||externalBusy;
 const run=async(label:string,fn:()=>Promise<void>)=>{setWorking(label);setError('');setMessage('');try{await fn()}catch(e){setError(e instanceof Error?e.message:'CODEO request failed')}finally{setWorking('')}};
 const refresh=async()=>setProjects(await api<CodeoProject[]>('/codeo/projects'));
 useEffect(()=>{mounted.current=true;void run('Loading private projects',refresh);return()=>{mounted.current=false}},[]);
 const open=(p:CodeoProject)=>{if(!mounted.current)return;setSelected(p);setCode(serialize(p.program));setMessage('Loaded saved project.');setError('')};
 const mayReplace=()=>!dirty||window.confirm('Discard your unsaved scene edits?');
 const save=()=>run('Saving project',async()=>{
  const payload={program:JSON.parse(code)};
  const p=selected?await api<CodeoProject>('/codeo/projects/'+selected.id,'PUT',{...payload,revision:selected.revision}):await api<CodeoProject>('/codeo/projects','POST',payload);
  open(p);await refresh();setMessage('Private CODEO project saved.');
 });
 const updateScene=(i:number,patch:Partial<Scene>)=>{if(program)setCode(serialize({...program,scenes:program.scenes.map((s,index)=>i===index?{...s,...patch}:s)}))};
 return <section aria-label="CODEO Studio" className="codeo-workspace">
  <div className="page-title"><div><h1>Code2Video</h1><p>CODEO Studio · repository showcases, code walkthroughs and motion graphics</p></div><div className="row"><a className="secondary" href="https://github.com/CodesbyFebin/Codeo-" target="_blank" rel="noreferrer"><GitBranch size={16}/> Standalone CODEO</a><button className="primary" disabled={busy||!program} onClick={()=>void save()}><Save size={16}/>Save CODEO project</button></div></div>
  <div className="codeo-grid">
   <aside className="stack">
    <section className="panel codeo-scan"><h2><GitBranch size={18}/>Repository to video</h2><p className="muted">Official public GitHub metadata only. No cloning, code execution or fabricated fallback.</p>
     <form onSubmit={e=>{e.preventDefault();if(!mayReplace())return;void run('Scanning GitHub',async()=>{const p=await api<CodeoProject>('/codeo/scan','POST',{url,duration,ratio});open(p);await refresh();setMessage('Repository snapshot saved and storyboard created.')})}}>
      <label>Public GitHub repository URL<input type="url" required placeholder="https://github.com/owner/repo" value={url} onChange={e=>setUrl(e.target.value)}/></label>
      <label>Video duration<select value={duration} onChange={e=>setDuration(Number(e.target.value) as 30|60|90)}><option value={30}>30 seconds</option><option value={60}>60 seconds</option><option value={90}>90 seconds</option></select></label>
      <label>Output format<select value={ratio} onChange={e=>setRatio(e.target.value as Ratio)}><option value="vertical">9:16</option><option value="landscape">16:9</option><option value="square">1:1</option></select></label>
      <button className="primary" disabled={busy}><Search size={15}/>Scan &amp; build storyboard</button>
     </form>
    </section>
    <section className="panel"><div className="row between"><h2><Layers size={18}/>Templates</h2></div><div className="codeo-templates">{templates.map(t=><button key={t.label} className="secondary" disabled={busy} onClick={()=>{if(!mayReplace())return;setSelected(null);setCode(serialize(t.program));setError('');setMessage('Editable template loaded. Replace the instructional text with your material.')}}><Code2 size={15}/>{t.label}</button>)}</div></section>
    <section className="panel"><div className="row between"><h2><BookOpen size={18}/>Saved projects</h2><button className="icon-btn" aria-label="New CODEO project" disabled={busy} onClick={()=>{if(mayReplace()){setSelected(null);setCode(serialize(templates[0].program));setError('');setMessage('New unsaved project.')}}}><Plus size={18}/></button></div>{projects.length===0?<p className="muted">No saved CODEO projects.</p>:<div className="codeo-projects">{projects.map(p=><div className={'codeo-project '+(selected?.id===p.id?'selected':'')} key={p.id}><button disabled={busy} onClick={()=>{if(mayReplace())open(p)}}><strong>{p.program.title}</strong><small>{p.program.scenes.length} scenes · revision {p.revision}</small></button><button className="icon-btn" aria-label={'Delete '+p.program.title} disabled={busy} onClick={()=>{if(!window.confirm('Delete this saved CODEO project? Already compiled assets and rendered outputs are retained.'))return;void run('Deleting project',async()=>{await api('/codeo/projects/'+p.id,'DELETE');if(mounted.current&&selected?.id===p.id)setSelected(null);await refresh()})}}><Trash2 size={15}/></button></div>)}</div>}</section>
   </aside>
   <div className="stack">
    {error&&<div role="alert" className="error">{error}</div>}{working&&<div className="notice" role="status">{working}…</div>}{message&&<div className="notice" role="status">{message}</div>}
    <section className="panel"><div className="row between"><h2><Code2 size={18}/>Scene program</h2><span className="muted">{selected?dirty?'Unsaved changes':'Saved revision '+selected.revision:'Unsaved project'}</span></div>
     <label>JSON scene code<textarea rows={19} spellCheck={false} className="codeo-json" value={code} onChange={e=>setCode(e.target.value)}/></label>
     <p className="muted">Safe declarative JSON: printable ASCII text, up to eight scenes, 90 seconds total. Code is displayed literally. Animated scenes use a bounded FFmpeg zoom, not arbitrary scripts.</p>
     <div className="row"><button className="primary" disabled={busy||!rendererReady||!program} onClick={onCompile}><Film size={16}/>Compile to storyboard</button>{selected&&!dirty&&<><a className="secondary" href={base+'api/codeo/projects/'+selected.id+'/program.json'}><Download size={15}/>JSON</a><a className="secondary" href={base+'api/codeo/projects/'+selected.id+'/storyboard.srt'}><Download size={15}/>Scene SRT</a></>}</div>
     {!program&&<p className="error">Fix JSON structure, scene durations, or theme values before compiling. Server validation enforces all field limits.</p>}
    </section>
    {program&&<section className="panel"><div className="row between"><h2><Film size={18}/>Storyboard</h2><span className="muted">{program.scenes.length} scenes · {total.toFixed(1)}s</span></div>
     <div className="codeo-timeline" aria-label="Story timeline">{program.scenes.map((s,i)=><div key={i} style={{flex:s.seconds,background:'var(--accent)',opacity:0.55+((i%3)*0.2)}} title={s.heading}><span>{i+1}</span></div>)}</div>
     <div className="codeo-scenes">{program.scenes.map((scene,i)=><article className="codeo-scene" key={i}><div className={'codeo-card '+scene.theme}><small>SCENE {i+1} · {scene.seconds}s</small><strong>{scene.heading}</strong><p>{scene.body}</p></div><div className="field-grid"><label>Layout<select value={scene.layout||'card'} onChange={e=>updateScene(i,{layout:e.target.value as Scene['layout']})}><option value="card">Card</option><option value="title">Title</option><option value="code">Code</option><option value="metric">Metric</option></select></label><label>Motion<select value={scene.motion||'still'} onChange={e=>updateScene(i,{motion:e.target.value as Scene['motion']})}><option value="still">Still</option><option value="zoom">Slow zoom</option></select></label></div></article>)}</div>
     <p className="muted">Storyboard layout preview. Actual image and motion rendering occur in FFmpeg; the resulting contact sheet is available after export.</p>
    </section>}
   </div>
   {selected?.source&&<section className="panel codeo-source"><h2><GitBranch size={18}/>Verified API snapshot</h2><a href={selected.source.url} target="_blank" rel="noreferrer" className="codeo-repo-name">{selected.source.fullName}</a><p className="muted">{selected.source.description||'No description supplied.'}</p><div className="codeo-metrics"><div><small>Stars</small><strong>{selected.source.stars.toLocaleString()}</strong></div><div><small>Forks</small><strong>{selected.source.forks.toLocaleString()}</strong></div></div><p className="muted">Fetched {new Date(selected.source.scannedAt).toLocaleString()} · branch {selected.source.defaultBranch} · license {selected.source.license||'not reported'}</p><h3>Language bytes</h3>{selected.source.languages.map(l=><div key={l.name} className="codeo-language"><div className="row between"><span>{l.name}</span><span>{l.percent}%</span></div><progress max={100} value={l.percent}/></div>)}<h3>Root entries</h3><div className="codeo-files">{selected.source.rootEntries.map((r,i)=><code key={i}>{r.name}{r.type==='dir'?'/':''}</code>)}</div><p className="muted">Source observations are not benchmark results or code audits. Edited scenes may contain your own statements.</p></section>}
  </div>
 </section>;
}
