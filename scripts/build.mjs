import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url));
for(const app of ['socialhub','factory']){
 const cwd=resolve(root,'apps',app);
 const r=spawnSync(process.execPath,[resolve(root,'node_modules/vite/bin/vite.js'),'build'],{cwd,env:{...process.env,FACTORY_BASE:app==='factory'?'/factory/':'/'},stdio:'inherit'});
 if(r.status!==0)process.exit(r.status??1);
}
