import {createApp} from './app.ts';
process.umask(0o077);
const production=process.env.NODE_ENV==='production';
const port=Number(process.env.PORT??3000);
const app=await createApp({dataDir:process.env.DATA_DIR??'./data',origin:process.env.APP_ORIGIN??'http://localhost:'+port,production,socialhubOrigin:process.env.SOCIALHUB_INTERNAL_ORIGIN,invite:process.env.REGISTRATION_KEY,ollamaOrigin:process.env.OLLAMA_ORIGIN,ollamaModel:process.env.OLLAMA_MODEL,openaiKey:process.env.OPENAI_API_KEY,openaiModel:process.env.OPENAI_MODEL,maxStorage:Number(process.env.MAX_STORAGE_BYTES??2147483648)});
await app.listen({port,host:process.env.HOST??'127.0.0.1'});
console.log('AI Shorts & Video Factory 2.0 listening on port '+port);
for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>{void app.close().then(()=>process.exit(0))});
