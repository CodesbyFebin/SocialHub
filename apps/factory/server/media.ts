import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir,writeFile,stat,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {z} from 'zod';
export const encoders={vertical:[720,1280],landscape:[1280,720],square:[720,720]} as const;
export const renderSchema=z.object({title:z.string().trim().min(1).max(120),ratio:z.enum(['vertical','landscape','square']),clips:z.array(z.object({assetId:z.string().uuid(),start:z.number().min(0).max(3600),duration:z.number().min(1).max(90)})).min(1).max(8),captions:z.string().max(4000).default(''),audio:z.boolean().default(true),narration:z.string().max(1500).default(''),voice:z.enum(['slt','rms','awb','kal','kal16']).default('slt')}).strict().refine(x=>x.clips.reduce((s,c)=>s+c.duration,0)<=90,'Maximum total duration: 90 seconds');
export type RenderInput=z.infer<typeof renderSchema>;
export type MediaInfo={kind:'image'|'video';format:string;width:number;height:number;duration:number;audio:boolean};
export function detect(b:Buffer):{format:string;kind:'image'|'video'} {
  if(b.length<16)throw new Error('Unsupported or truncated media.');
  if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return {format:'png_pipe',kind:'image'};
  if(b[0]===255&&b[1]===216&&b[2]===255)return {format:'jpeg_pipe',kind:'image'};
  if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return {format:'webp_pipe',kind:'image'};
  if(b.toString('ascii',4,8)==='ftyp')return {format:'mov',kind:'video'};
  if(b.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])))return {format:'matroska',kind:'video'};
  throw new Error('Supported formats: PNG, JPEG, WebP, MP4, WebM.');
}
export function command(bin:string,args:string[],opts:{cwd?:string;timeout?:number;onData?:(s:string)=>void}={}):Promise<string> {
  return new Promise((resolve,reject)=>{
    const executable=bin==='ffmpeg'?(process.env.FFMPEG_PATH||bin):bin==='ffprobe'?(process.env.FFPROBE_PATH||bin):bin;
    const child=spawn(executable,args,{cwd:opts.cwd,stdio:['ignore','pipe','pipe'],shell:false});
    let out='',err='',expired=false;
    const timer=setTimeout(()=>{expired=true;child.kill('SIGKILL')},opts.timeout??120_000);
    child.stdout.on('data',d=>{out=(out+d.toString()).slice(-2_000_000)});
    child.stderr.on('data',d=>{err=(err+d.toString()).slice(-12000);opts.onData?.(d.toString())});
    child.once('error',e=>{clearTimeout(timer);reject(e)});
    child.once('close',(code,signal)=>{clearTimeout(timer);code===0&&!expired?resolve(out):reject(new Error(expired?'Media operation timed out.':bin+' failed ('+(signal??code)+'): '+err.slice(-400)))});
  });
}
const probeSchema=z.object({streams:z.array(z.object({codec_type:z.string(),width:z.number().optional(),height:z.number().optional()})),format:z.object({duration:z.string().optional()})});
export async function probe(path:string,kind:{format:string;kind:'image'|'video'}):Promise<MediaInfo> {
  const data=probeSchema.parse(JSON.parse(await command('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-f',kind.format,'-show_entries','stream=codec_type,width,height:format=duration','-of','json',path],{timeout:15000})));
  const video=data.streams.find(x=>x.codec_type==='video');
  if(!video?.width||!video.height||video.width>4096||video.height>4096||video.width<16||video.height<16)throw new Error('Unsupported media dimensions (16–4096px).');
  const duration=kind.kind==='video'?Number(data.format.duration):0;
  if(kind.kind==='video'&&(!Number.isFinite(duration)||duration<0.1||duration>3600))throw new Error('Video duration must be 0.1–3600 seconds.');
  return {...kind,width:video.width,height:video.height,duration,audio:data.streams.some(x=>x.codec_type==='audio')};
}
function timestamp(sec:number){const ms=Math.round(sec*1000);return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(ms%1000).padStart(3,'0')}
export function makeSrt(text:string,duration:number){
  const words=text.replace(/[<>\u0000-\u001f]/g,' ').trim().split(/\s+/).filter(Boolean);
  if(!words.length)return '';
  const chunks:string[]=[];for(let i=0;i<words.length;i+=7)chunks.push(words.slice(i,i+7).join(' ').slice(0,160));
  if(chunks.length>Math.floor(duration*2))throw new Error('Too much caption text for the chosen duration.');
  return chunks.map((x,i)=>[i+1,timestamp(i*duration/chunks.length)+' --> '+timestamp((i+1)*duration/chunks.length),x,''].join('\n')).join('\n');
}
export async function hash(path:string){const h=createHash('sha256');for await(const chunk of createReadStream(path))h.update(chunk);return h.digest('hex')}
const base=['-hide_banner','-nostdin','-loglevel','error','-y','-filter_threads','1','-filter_complex_threads','1'];
export async function render(dir:string,input:RenderInput,assets:Map<string,{path:string;info:MediaInfo}>,update:(stage:string,progress:number)=>void,externalVoice?:{engine:string;model:string;language:string;speaker:string;requestId:string;duration:number;sha256:string}){
  await mkdir(dir,{recursive:true,mode:0o700});const [w,h]=encoders[input.ratio];const total=input.clips.reduce((s,c)=>s+c.duration,0);
  const srt=makeSrt(input.captions,total);
  if(srt)await writeFile(join(dir,'captions.srt'),srt);
  if(input.narration.trim()&&!externalVoice){
    if(!/^[\x20-\x7E\n\r\t]+$/.test(input.narration))throw new Error('Offline English voiceover supports ASCII text only.');
    update('Synthesizing offline voiceover',3);
    await writeFile(join(dir,'narration.txt'),input.narration);
    await command('ffmpeg',[...base,'-f','lavfi','-i','flite=textfile=narration.txt:voice='+input.voice,'-ar','48000','-ac','2','narration.wav'],{cwd:dir,timeout:60000});
    const voiceDuration=Number((await command('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1','narration.wav'],{cwd:dir})).trim());
    if(!Number.isFinite(voiceDuration)||voiceDuration>total+0.05)throw new Error('Narration exceeds timeline; shorten script or extend clips.');
  }
  const names:string[]=[];
  for(let i=0;i<input.clips.length;i++){
    const clip=input.clips[i],a=assets.get(clip.assetId);if(!a)throw new Error('Missing asset.');
    if(a.info.kind==='video'&&clip.start+clip.duration>a.info.duration+0.05)throw new Error('Clip exceeds source duration.');
    if(a.info.kind==='image'&&clip.start!==0)throw new Error('Still image start must be zero.');
    update('Processing clip '+(i+1)+' of '+input.clips.length,Math.round(5+65*i/input.clips.length));
    const name='clip-'+i+'.mp4';names.push(name);
    // Image inputs are looped from the stored, validated bytes. No user filenames or filter syntax.
    const args=[...base,'-protocol_whitelist','file,pipe',...(a.info.kind==='image'?['-stream_loop','-1']:['-ss',String(clip.start)]),'-threads','1','-f',a.info.format,'-i',a.path];
    const useAudio=input.audio&&a.info.audio;
    if(!useAudio)args.push('-f','lavfi','-i','anullsrc=r=48000:cl=stereo:d='+String(clip.duration));
    args.push('-map','0:v:0','-map',useAudio?'0:a:0':'1:a:0','-vf',`scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,fps=30,format=yuv420p`,'-af','apad=whole_dur='+String(clip.duration),'-t',String(clip.duration),'-c:v','libx264','-threads','1','-preset','veryfast','-crf','23','-maxrate','4M','-bufsize','8M','-c:a','aac','-threads:a','1','-ar','48000','-ac','2','-b:a','128k','-movflags','+faststart',name);
    await command('ffmpeg',args,{cwd:dir,timeout:Math.min(300000,30000+clip.duration*5000)});
  }
  await writeFile(join(dir,'concat.txt'),names.map(n=>"file '"+n+"'").join('\n')+'\n');
  update('Joining clips and applying captions',75);
  const voice=Boolean(input.narration.trim());
  const finalArgs=[...base,'-threads','1','-f','concat','-safe','1','-i','concat.txt'];
  if(voice)finalArgs.push('-i','narration.wav','-filter_complex',`[0:a]atrim=duration=${total},volume=0.20[a];[1:a]apad=whole_dur=${total},atrim=duration=${total}[n];[a][n]amix=inputs=2:duration=shortest:normalize=0[out]`,'-map','0:v:0','-map','[out]');
  const fonts=process.env.CODEO_FONT_DIR&&/^[a-zA-Z0-9_./-]+$/.test(process.env.CODEO_FONT_DIR)?':fontsdir='+process.env.CODEO_FONT_DIR:'';
  if(srt)finalArgs.push('-vf',"subtitles=captions.srt"+fonts+":force_style='FontName=DejaVu Sans,FontSize=20,Outline=2,Alignment=2,MarginV=25'",'-c:v','libx264','-threads','1','-preset','veryfast','-crf','23','-maxrate','4M','-bufsize','8M');
  else finalArgs.push('-c:v','copy');
  finalArgs.push(...(voice?['-c:a','aac','-b:a','128k','-ar','48000','-ac','2']:['-c:a','copy']),'-t',String(total),'-movflags','+faststart','video.mp4');
  await command('ffmpeg',finalArgs,{cwd:dir,timeout:Math.min(480000,45000+total*5000)});
  update('Checking exported media',92);
  const path=join(dir,'video.mp4'),info=await probe(path,{format:'mov',kind:'video'});
  if(info.width!==w||info.height!==h||Math.abs(info.duration-total)>0.5)throw new Error('Export verification failed.');
  update('Creating export poster',94);
  await command('ffmpeg',[...base,'-threads','1','-i','video.mp4','-frames:v','1','-threads:v','1','-q:v','3','poster.jpg'],{cwd:dir});
  // Six sampled frames from the verified output, not guessed visual scores.
  const sheet='contact-sheet.jpg';
  update('Creating contact sheet',96);
  await command('ffmpeg',[...base,'-threads','1','-i','video.mp4','-vf',`fps=${6/total},scale=240:240:force_original_aspect_ratio=decrease,pad=240:240:(ow-iw)/2:(oh-ih)/2:color=0x101018,tile=3x2:padding=4:margin=4`,'-frames:v','1','-threads:v','1','-q:v','3',sheet],{cwd:dir,timeout:30000});
  const sheetInfo=await probe(join(dir,sheet),{kind:'image',format:'jpeg_pipe'});
  for(const n of [...names,'concat.txt','narration.txt','narration.wav'])await rm(join(dir,n),{force:true});
  const manifest={version:2,engine:'FFmpeg',title:input.title,ratio:input.ratio,source:input.clips,voiceover:externalVoice??(input.narration.trim()?{engine:'libflite',voice:input.voice,language:'English'}:null),captionTiming:srt?'estimated equal intervals (not speech recognition)':'none',...info,bytes:(await stat(path)).size,sha256:await hash(path),contactSheet:{width:sheetInfo.width,height:sheetInfo.height,bytes:(await stat(join(dir,sheet))).size,sha256:await hash(join(dir,sheet))}};
  await writeFile(join(dir,'manifest.json'),JSON.stringify(manifest,null,2));
  return manifest;
}
