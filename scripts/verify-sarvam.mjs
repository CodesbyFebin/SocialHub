// Explicit, real billable-provider acceptance test; no substitute response.
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {sarvamNarration} from '../apps/factory/server/providers.ts';
if(process.env.VERIFY_REAL_SARVAM!=='yes'||!process.env.SARVAM_API_KEY)throw Error('Set VERIFY_REAL_SARVAM=yes and SARVAM_API_KEY privately to authorize one real call.');
const dir=await mkdtemp(join(tmpdir(),'socialhub-sarvam-check-'));
try{const receipt=await sarvamNarration('നമസ്കാരം. ഇത് സോഷ്യൽഹബിന്റെ യഥാർത്ഥ ശബ്ദ പരിശോധനയാണ്.','shubh',process.env.SARVAM_API_KEY,join(dir,'speech.wav'));console.log(JSON.stringify(receipt,null,2));}finally{await rm(dir,{recursive:true,force:true});}
