import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compileScene,sceneProgram} from '../server/code2video.ts';
import {render} from '../server/media.ts';
import {randomUUID} from 'node:crypto';
test('declarative Code2Video renders actual PNG scene and MP4; executable fields rejected',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'code2video-test-'));
 try{
 const p=sceneProgram.parse({title:'Proof',ratio:'vertical',scenes:[{heading:'Code to video',body:'This frame is rendered from a safe scene program.',seconds:1,theme:'violet'}]});
 assert.throws(()=>sceneProgram.parse({...p,exec:'arbitrary code'}));
 const id=randomUUID(),path=join(dir,'scene.png');const info=await compileScene(p.scenes[0],p.ratio,path);
 assert.equal(info.width,720);assert.equal(info.height,1280);
 const result=await render(join(dir,'output'),{title:p.title,ratio:p.ratio,clips:[{assetId:id,start:0,duration:1}],captions:'',audio:false,narration:'',voice:'slt'},new Map([[id,{path,info}]]),()=>{});
 assert.equal(result.width,720);assert.equal(result.height,1280);assert.match(result.sha256,/^[a-f0-9]{64}$/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
