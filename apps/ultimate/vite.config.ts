import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
const offline=process.env.ULTIMATE_OFFLINE==='1';
export default defineConfig({base:offline?'./':'/ultimate/',plugins:[react()],define:{__ULTIMATE_OFFLINE__:JSON.stringify(offline)},build:{outDir:offline?'dist-offline':'dist',assetsInlineLimit:offline?Infinity:4096,modulePreload:false,rollupOptions:{output:{inlineDynamicImports:true}}}});
