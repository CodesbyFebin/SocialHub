import {z} from 'zod';
import {mkdtemp,writeFile,rm,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {command,encoders,probe} from './media.ts';

const printable=z.string().regex(/^[\x20-\x7e]*$/);
const bodyText=z.string().regex(/^[\x20-\x7e\n\t]*$/);
export const sceneProgram=z.object({
 title:printable.trim().min(1).max(100),
 ratio:z.enum(['vertical','landscape','square']),
 scenes:z.array(z.object({
  heading:printable.trim().min(1).max(32),body:bodyText.trim().min(1).max(150).refine(x=>x.split('\n').length<=8,'Maximum eight text lines'),
  seconds:z.number().min(1).max(20),theme:z.enum(['violet','ocean','forest','amber']),
  layout:z.enum(['card','title','code','metric']).optional(),
  motion:z.enum(['still','zoom']).optional()
 }).strict()).min(1).max(8)
}).strict().refine(p=>p.scenes.reduce((s,x)=>s+x.seconds,0)<=90,'Program exceeds 90 seconds');
export type SceneProgram=z.infer<typeof sceneProgram>;
type Scene=SceneProgram['scenes'][0];
const palettes={violet:['201337','B89AFF'],ocean:['10273B','72D3FF'],forest:['153229','A6F0BF'],amber:['39261B','F6C87B']};
function wrap(text:string,width:number,code=false){
 const output:string[]=[];
 for(const paragraph of text.replace(/\t/g,'  ').split('\n')){
  if(code){for(let i=0;i<Math.max(1,paragraph.length);i+=width)output.push(paragraph.slice(i,i+width));continue;}
  let line='';
  for(const word of paragraph.split(/\s+/)){
   if(word.length>width){if(line)output.push(line);line='';for(let i=0;i<word.length;i+=width)output.push(word.slice(i,i+width));}
   else if((line+' '+word).trim().length>width){output.push(line);line=word;}
   else line=(line+' '+word).trim();
  }
  if(line)output.push(line);else if(!paragraph)output.push('');
 }
 return output.join('\n');
}
const fontRoot='/usr/share/fonts/truetype/dejavu/';
async function sceneImage(scene:Scene,ratio:SceneProgram['ratio'],dir:string){
 const [w,h]=encoders[ratio], [bg,accent]=palettes[scene.theme],layout=scene.layout??'card';
 const heading=wrap(scene.heading,Math.max(15,Math.floor(w/42)));
 const body=wrap(scene.body,Math.min(50,Math.floor(w/20)),layout==='code');
 const headLines=heading.split('\n').length,bodyLines=Math.max(1,body.split('\n').length);
 const hf=Math.min(Math.round(w/(layout==='title'?19:22)),Math.floor(h*0.22/(headLines*1.25)));
 const bf=Math.max(10,Math.min(Math.round(w/32),Math.floor(h*0.50/(bodyLines*1.24)),layout==='metric'?40:36));
 await writeFile(join(dir,'heading.txt'),heading);
 await writeFile(join(dir,'body.txt'),body);
 // Fixed filter graph; all user/repository text lives in literal text files.
 const left=layout==='code'||layout==='metric';
 const box=layout==='code'?[`drawbox=x=iw*0.05:y=ih*0.38:w=iw*0.90:h=ih*0.55:color=black@0.45:t=fill`]:layout==='metric'?[`drawbox=x=iw*0.05:y=ih*0.36:w=iw*0.90:h=ih*0.58:color=0x${accent}@0.10:t=fill`]:[];
 const filters=[
  `drawbox=x=0:y=0:w=iw:h=12:color=0x${accent}:t=fill`,...box,
  `drawtext=fontfile=${fontRoot}DejaVuSans-Bold.ttf:textfile=heading.txt:expansion=none:fontcolor=0x${accent}:fontsize=${hf}:x=${left?'w*0.08':'(w-text_w)/2'}:y=h*${layout==='title'?0.19:0.12}:line_spacing=6`,
  `drawtext=fontfile=${fontRoot}${layout==='code'?'DejaVuSansMono':'DejaVuSans'}.ttf:textfile=body.txt:expansion=none:fontcolor=white:fontsize=${bf}:x=${left?'w*0.08':'(w-text_w)/2'}:y=h*0.40:line_spacing=${Math.max(2,Math.floor(bf*0.18))}`
 ];
 await command('ffmpeg',['-hide_banner','-nostdin','-loglevel','error','-y','-f','lavfi','-i',`color=c=0x${bg}:s=${w}x${h}`,'-vf',filters.join(','),'-frames:v','1','-threads','1','scene.png'],{cwd:dir,timeout:15000});
}
async function move(from:string,to:string){await rename(from,to).catch(async()=>{const {copyFile}=await import('node:fs/promises');await copyFile(from,to)});}
export async function compileScene(scene:Scene,ratio:SceneProgram['ratio'],output:string){
 const temp=await mkdtemp(join(tmpdir(),'socialhub-code2video-'));
 try{
  const [w,h]=encoders[ratio];
  await sceneImage(scene,ratio,temp);
  await move(join(temp,'scene.png'),output);
  const info=await probe(output,{kind:'image',format:'png_pipe'});
  if(info.width!==w||info.height!==h)throw new Error('Compiled scene dimensions are invalid.');return info;
 }finally{await rm(temp,{recursive:true,force:true});}
}
// A real, bounded motion clip from the same safe scene program; no arbitrary code.
export async function compileSceneMedia(scene:Scene,ratio:SceneProgram['ratio'],output:string){
 if(scene.motion!=='zoom')return compileScene(scene,ratio,output);
 const temp=await mkdtemp(join(tmpdir(),'socialhub-codeo-motion-'));
 try{
  const [w,h]=encoders[ratio],frames=Math.ceil(scene.seconds*30);
  await sceneImage(scene,ratio,temp);
  const filter=`scale=${w*2}:${h*2},zoompan=z='1+0.035*on/${Math.max(1,frames-1)}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=${frames}:s=${w}x${h}:fps=30,format=yuv420p`;
  await command('ffmpeg',['-hide_banner','-nostdin','-loglevel','error','-y','-filter_threads','1','-i','scene.png','-vf',filter,'-frames:v',String(frames),'-c:v','libx264','-threads','2','-preset','veryfast','-crf','23','-maxrate','4M','-bufsize','8M','-movflags','+faststart','scene.mp4'],{cwd:temp,timeout:80000});
  await move(join(temp,'scene.mp4'),output);
  const info=await probe(output,{kind:'video',format:'mov'});
  if(info.width!==w||info.height!==h||Math.abs(info.duration-scene.seconds)>0.08)throw new Error('Compiled motion scene verification failed.');
  return info;
 }finally{await rm(temp,{recursive:true,force:true});}
}
