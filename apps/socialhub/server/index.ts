import {createApp} from './app.ts';
const app=await createApp();
const port=Number(process.env.PORT||3000);
await app.listen({port,host:process.env.HOST||'0.0.0.0'});
console.log('SocialHub 2.0 listening on port '+port);
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{void app.close().then(()=>process.exit(0))});
