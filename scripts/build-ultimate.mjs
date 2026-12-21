import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,cpSync,mkdirSync,readdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),cwd=resolve(root,'apps/ultimate');
function build(offline){const ret=spawnSync(process.execPath,[resolve(root,'node_modules/vite/bin/vite.js'),'build'],{cwd,env:{...process.env,ULTIMATE_OFFLINE:offline?'1':'0'},stdio:'inherit'});if(ret.status!==0)process.exit(ret.status??1)}
build(false);
const target=resolve(root,'apps/socialhub/dist/ultimate');mkdirSync(target,{recursive:true});cpSync(resolve(cwd,'dist'),target,{recursive:true});
build(true);
const dist=resolve(cwd,'dist-offline');let html=readFileSync(resolve(dist,'index.html'),'utf8');
html=html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g,(_m,src)=>'<script type="module">'+readFileSync(resolve(dist,src),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>');
html=html.replace(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g,(_m,src)=>'<style>'+readFileSync(resolve(dist,src),'utf8')+'</style>');
if(!html.includes('<script type="module">')||!html.includes('<style>')||/<script[^>]+src=|<link[^>]+rel="stylesheet"/.test(html))throw Error('Standalone inlining failed');
mkdirSync(resolve(root,'standalone'),{recursive:true});writeFileSync(resolve(root,'standalone/index.html'),html);
console.log('Standalone HTML bytes',Buffer.byteLength(html));
