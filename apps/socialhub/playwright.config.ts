import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'tests/browser',workers:1,timeout:30000,use:{baseURL:'http://127.0.0.1:3711',launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{}},
 webServer:{command:'npm start',url:'http://127.0.0.1:3711/api/health',reuseExistingServer:false,env:{PORT:'3711',HOST:'127.0.0.1',DATABASE_PATH:':memory:',PUBLIC_ORIGIN:'http://127.0.0.1:3711',NODE_ENV:'test',REGISTRATION_OPEN:'true'}},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}]
});
