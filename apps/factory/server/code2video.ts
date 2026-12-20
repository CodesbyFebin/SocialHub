import {z} from 'zod';
import {mkdtemp,writeFile,rm,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {command,encoders,probe} from './media.ts';
const printable=z.string().regex(/^[\x20-\x7e]*$/);
export const sceneProgram=z.object({title:printable.min(1).max(100),ratio:z.enum(['vertical','landscape','square']),scenes:z.array(z.object({heading:printable.min(1).max(32),body:printable.min(1).max(150),seconds:z.number().min(1).max(20),theme:z.enum(['violet','ocean','forest','amber'])}).strict()).min(1).max(8)}).strict().refine(p=>p.scenes.reduce((s,x)=>s+x.seconds,0)<=90,'Program exceeds 90 seconds');
export type SceneProgram=z.infer<typeof sceneProgram>;
const palettes={violet:['201337','B89AFF'],ocean:['10273B','72D3FF'],forest:['153229','A6F0BF'],amber:['39261B','F6C87B']};
function wrap(text:string,width:number){const lines:string[]=[];let line='';for(const word of text.split(/\s+/)){if(word.length>width){if(line)lines.push(line);line='';for(let i=0;i<word.length;i+=width)lines.push(word.slice(i,i+width));}else if((line+' '+word).trim().length>width){lines.push(line);line=word;}else line=(line+' '+word).trim();}if(line)lines.push(line);return lines.join('\n');}
export async function compileScene(scene:SceneProgram['scenes'][0],ratio:SceneProgram['ratio'],output:string){
 const temp=await mkdtemp(join(tmpdir(),'socialhub-code2video-'));
 try{
  const [w,h]=encoders[ratio], [bg,accent]=palettes[scene.theme];
  await writeFile(join(temp,'heading.txt'),wrap(scene.heading,20));
  await writeFile(join(temp,'body.txt'),wrap(scene.body,26));
  // Text never interpolates into the FFmpeg filter or shell; fixed files and expansion=none.
  const filter=`drawbox=x=0:y=0:w=iw:h=12:color=0x${accent}:t=fill,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:textfile=heading.txt:expansion=none:fontcolor=0x${accent}:fontsize=${Math.round(w/22)}:x=(w-text_w)/2:y=h*0.18:line_spacing=12,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:textfile=body.txt:expansion=none:fontcolor=white:fontsize=${Math.round(w/32)}:x=(w-text_w)/2:y=h*0.42:line_spacing=16`;
  await command('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i',`color=c=0x${bg}:s=${w}x${h}`,'-vf',filter,'-frames:v','1','-threads','1','scene.png'],{cwd:temp,timeout:15000});
  await rename(join(temp,'scene.png'),output).catch(async()=>{const {copyFile}=await import('node:fs/promises');await copyFile(join(temp,'scene.png'),output)});
  const info=await probe(output,{kind:'image',format:'png_pipe'});
  if(info.width!==w||info.height!==h)throw new Error('Compiled scene dimensions are invalid.');return info;
 }finally{await rm(temp,{recursive:true,force:true});}
}
