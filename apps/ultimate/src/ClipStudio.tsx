import React,{useEffect,useRef,useState} from 'react';
import {OFFLINE} from './records';
const input='w-full rounded-xl border border-white/15 bg-[#101018] px-3 py-2 text-sm text-white';
const btn='rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold disabled:opacity-40';
const sizes={vertical:[720,1280],landscape:[1280,720],square:[720,720]} as const;
type Ratio=keyof typeof sizes;
type Job={id:string;status:string;stage:string;progress:number;error?:string;result?:{sha256:string;width:number;height:number;duration:number;bytes:number;audio:boolean}};
type Receipt={sha256:string;bytes:number;width:number;height:number;sourceStart:number;requestedDuration:number;format:string;audio:false;engine:string};
async function call(path:string,body?:object|File,extra:Record<string,string>={}){
 const r=await fetch('/factory/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:{'x-factory-request':'1',...(body?{'content-type':body instanceof File?'application/octet-stream':'application/json'}:{}),...extra},body:body instanceof File?body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(120000)});
 const j=await r.json();if(!r.ok)throw Error(j.error??'Factory request failed');return j;
}
export async function browserClip(video:HTMLVideoElement,start:number,duration:number,ratio:Ratio,caption:string,signal:AbortSignal){
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('Native video recording is unavailable. Use a current Chromium browser or the hosted renderer.');
 const mime=['video/mp4;codecs=avc1.420020','video/webm;codecs=vp9','video/webm;codecs=vp8'].find(t=>MediaRecorder.isTypeSupported(t));
 if(!mime)throw Error('No supported native video encoder.');
 if(video.readyState<2)throw Error('Video is not ready.');
 const [width,height]=sizes[ratio],canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');
 const draw=()=>{
  const scale=Math.max(width/video.videoWidth,height/video.videoHeight),w=video.videoWidth*scale,h=video.videoHeight*scale;
  ctx.drawImage(video,(width-w)/2,(height-h)/2,w,h);
  if(caption){ctx.font='bold '+Math.round(width*.045)+'px system-ui, sans-serif';ctx.textAlign='center';ctx.fillStyle='#101018d9';ctx.fillRect(0,height-110,width,85);ctx.fillStyle='#fff';ctx.fillText(caption,width/2,height-58,width-40);}
 };
 video.pause();video.muted=true;
 if(Math.abs(video.currentTime-start)>.02){await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>{video.removeEventListener('seeked',done);reject(Error('Video seek timed out'))},5000);function done(){clearTimeout(timer);resolve();}video.addEventListener('seeked',done,{once:true});video.currentTime=start;});}
 if(signal.aborted)throw Error('Clip canceled');
 draw();const stream=canvas.captureStream(30),rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2500000});
 let frame=0,timer:ReturnType<typeof setTimeout>|undefined;const chunks:Blob[]=[];
 try{
  const blob=await new Promise<Blob>((resolve,reject)=>{
   let failure='';
   const finish=(error='')=>{if(error)failure=error;video.pause();cancelAnimationFrame(frame);if(timer)clearTimeout(timer);if(rec.state!=='inactive')rec.stop();else if(error)reject(Error(error));};
   const cancel=()=>finish('Clip canceled');signal.addEventListener('abort',cancel,{once:true});
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   rec.onerror=()=>finish('Native video encoder failed');
   rec.onstop=()=>{signal.removeEventListener('abort',cancel);video.pause();cancelAnimationFrame(frame);if(timer)clearTimeout(timer);if(failure)reject(Error(failure));else resolve(new Blob(chunks,{type:mime}));};
   const step=()=>{if(video.currentTime>=start+duration||video.ended){finish();return;}draw();frame=requestAnimationFrame(step);};
   rec.start(250);timer=setTimeout(()=>finish('Video playback timed out'),duration*1000+10000);
   void video.play().then(()=>{frame=requestAnimationFrame(step)}).catch(()=>finish('Source playback failed'));
  });
  if(blob.size<100||blob.size>64*1024*1024)throw Error('Native export size invalid.');
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(v=>v.toString(16).padStart(2,'0')).join('');
  return {blob,receipt:{sha256,bytes:blob.size,width,height,sourceStart:start,requestedDuration:duration,format:mime.startsWith('video/mp4')?'mp4':'webm',audio:false,engine:'Canvas + MediaRecorder (silent local clip; requested duration)'} satisfies Receipt};
 }finally{if(timer)clearTimeout(timer);cancelAnimationFrame(frame);video.pause();if(rec.state!=='inactive')rec.stop();stream.getTracks().forEach(t=>t.stop());}
}
export default function ClipStudio(){
 const [file,setFile]=useState<File|null>(null),[source,setSource]=useState(''),[sourceDuration,setSourceDuration]=useState(0),[title,setTitle]=useState(''),[start,setStart]=useState(0),[duration,setDuration]=useState(2),[ratio,setRatio]=useState<Ratio>('vertical'),[caption,setCaption]=useState(''),[audio,setAudio]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[job,setJob]=useState<Job|null>(null),[proof,setProof]=useState<Receipt|null>(null),[output,setOutput]=useState('');
 const video=useRef<HTMLVideoElement>(null),abort=useRef<AbortController|null>(null);
 useEffect(()=>{if(!file){setSource('');return;}const url=URL.createObjectURL(file);setSource(url);setSourceDuration(0);return()=>URL.revokeObjectURL(url)},[file]);
 useEffect(()=>()=>{abort.current?.abort()},[]);
 useEffect(()=>()=>{if(output)URL.revokeObjectURL(output)},[output]);
 useEffect(()=>{if(OFFLINE||!job||['completed','failed'].includes(job.status))return;const id=job.id;let alive=true;const refresh=()=>{void call('jobs').then((all:Job[])=>{const next=all.find(j=>j.id===id);if(alive&&next)setJob(next)}).catch(e=>{if(alive)setMessage(e.message)})};const t=setInterval(refresh,2000);return()=>{alive=false;clearInterval(t)}},[job?.id,job?.status]);
 const render=async()=>{if(busy||!file||!video.current)return;setBusy(true);setMessage('');setJob(null);setProof(null);setOutput('');try{
  if(!Number.isFinite(start)||!Number.isFinite(duration)||start<0||duration<1||duration>(OFFLINE?30:90)||start+duration>sourceDuration+.02)throw Error('Choose a valid range inside the source video.');
  if(OFFLINE){const controller=new AbortController();abort.current=controller;const result=await browserClip(video.current,start,duration,ratio,caption,controller.signal);setOutput(URL.createObjectURL(result.blob));setProof(result.receipt);setMessage('Real local clip encoded. Download before closing this view.');}
  else{const asset=await call('assets',file,{'x-filename':encodeURIComponent(file.name.slice(0,120))});if(asset.kind!=='video')throw Error('Selected media is not a video.');if(start+duration>asset.duration+.05)throw Error('Clip range exceeds probed source duration.');
   const result=await call('jobs',{title:title.trim(),ratio,clips:[{assetId:asset.id,start,duration}],captions:caption,audio,narration:''});setJob(result);setMessage('Actual FFmpeg job queued. Progress reflects the backend.');}
 }catch(e){setMessage(e instanceof Error?e.message:'Clip failed');}finally{abort.current=null;setBusy(false)}};
 return <div className="rounded-2xl border border-white/10 bg-[#15151c] p-4 space-y-3"><h2 className="font-bold">Real clip editor</h2><p className="text-xs text-gray-400">{OFFLINE?'Local file → silent Canvas/MediaRecorder clip, no uploads. Max 30 seconds; browser encoder support required.':'Upload a private video → FFmpeg trim, center crop, captions and optional original audio. Max 32 MiB source; 90 seconds output.'}</p><label className="block text-sm">Source video<input aria-label="Source video" className={input} type="file" accept="video/mp4,video/webm" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f&&f.size>32*1024*1024){setMessage('Source exceeds 32 MiB.');return;}setFile(f??null);setJob(null);setProof(null);setOutput('');setTitle(f?.name.replace(/\.[^.]+$/,'').slice(0,100)??'');}}/></label>{source&&<><video ref={video} src={source} controls muted playsInline preload="auto" className="max-h-64 max-w-full rounded-xl" onLoadedMetadata={e=>setSourceDuration(e.currentTarget.duration)} onError={()=>setMessage('Browser could not decode source video.')}/><p className="text-xs text-gray-400">Source duration: {sourceDuration.toFixed(2)} seconds</p></>}
 <div className="grid sm:grid-cols-2 gap-3"><label className="text-sm">Clip title<input className={input} aria-label="Clip title" maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="text-sm">Aspect ratio<select className={input} aria-label="Clip aspect ratio" value={ratio} onChange={e=>setRatio(e.target.value as Ratio)}><option value="vertical">9:16 vertical</option><option value="landscape">16:9 landscape</option><option value="square">1:1 square</option></select></label><label className="text-sm">Start (seconds)<input className={input} aria-label="Clip start seconds" type="number" min="0" step=".1" value={start} onChange={e=>setStart(Number(e.target.value))}/></label><label className="text-sm">Length (seconds)<input className={input} aria-label="Clip length seconds" type="number" min="1" max={OFFLINE?30:90} step=".1" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label></div><label className="block text-sm">Caption<input aria-label="Clip caption" className={input} maxLength={200} value={caption} onChange={e=>setCaption(e.target.value)}/></label>{!OFFLINE&&<label className="flex gap-2 text-sm"><input type="checkbox" checked={audio} onChange={e=>setAudio(e.target.checked)}/>Keep original audio</label>}<button className={btn} disabled={busy||!file||!title.trim()||!sourceDuration} onClick={render}>Render actual clip</button> {busy&&OFFLINE&&<button className={btn} onClick={()=>abort.current?.abort()}>Cancel</button>}
 {message&&<p role="status" className="text-sm break-words">{message}</p>}{job&&<div className="space-y-2"><p className="text-sm">{job.status} · {job.error??job.stage}</p><progress max={100} value={job.progress} className="w-full"/>{job.status==='completed'&&<><video controls preload="metadata" src={'/factory/api/jobs/'+job.id+'/video.mp4'} className="max-h-64 rounded-xl"/><p className="text-xs break-all">SHA-256: {job.result?.sha256}</p><a className={btn} href={'/factory/api/jobs/'+job.id+'/video.mp4'} download>Download verified MP4</a> <a className="underline text-sm" href={'/factory/api/jobs/'+job.id+'/manifest.json'}>Manifest</a></>}</div>}{output&&proof&&<div className="space-y-2"><video controls src={output} className="max-h-64 rounded-xl"/><p className="text-xs break-all">Local SHA-256: {proof.sha256}</p><a className={btn} href={output} download={'socialhub-clip.'+proof.format}>Download local clip</a></div>}
 </div>;
}
