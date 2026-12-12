import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
import {readFileSync} from 'node:fs';
export const pwaOptions=base=>({
  registerType:'prompt',
  injectRegister:false,
  scope:base,
  includeAssets:['icons/*.png'],
  manifest:{
    id:base,
    name:'pereplet bookshelf',
    short_name:'pereplet',
    description:'Книжная полка клуба «Переплёт»',
    lang:'ru',
    start_url:base,
    scope:base,
    display:'standalone',
    background_color:'#f5f1e8',
    theme_color:'#f5f1e8',
    icons:[
      {src:'icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
      {src:'icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
      {src:'icons/icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'},
    ],
  },
  workbox:{
    // Cache the app shell only. Telegram, sessions and database calls stay online.
    globPatterns:['**/*.{js,css,html,png,ttf,webmanifest}'],
    globIgnores:['**/404.html'],
    navigateFallback:base+'index.html',
    navigateFallbackAllowlist:[new RegExp('^'+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))],
    cleanupOutdatedCaches:true,
    runtimeCaching:[],
  },
  devOptions:{enabled:false},
});
export default defineConfig(({command})=>({
  plugins: [react(), VitePWA(pwaOptions(command==='build'?'/pereplet-bookshelf/':'/')), {
    name: 'include-font-license',
    generateBundle() {
      this.emitFile({type:'asset',fileName:'404.html',source:`<!doctype html><html lang="ru"><meta charset="UTF-8"><title>pereplet bookshelf</title><script>const base='/pereplet-bookshelf/';const path=location.pathname.slice(base.length-1)+location.search+location.hash;location.replace(base+'?__route='+encodeURIComponent(path));</script></html>`});
      this.emitFile({type: 'asset', fileName: 'assets/OFL-Kirang-Haerang.txt', source: readFileSync(new URL('./assets/fonts/OFL-Kirang-Haerang.txt', import.meta.url), 'utf8')});
    },
  }],
  base: command==='build'?'/pereplet-bookshelf/':'/',
  publicDir: 'public',
  server: {
    host: '127.0.0.1', port: 4175, strictPort: true,
    fs: {deny: [
      '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
      '**/credentials/**', '**/supabase/**', '**/telegram-bot/**', '**/scripts/**', '*.secrets',
    ]},
  },
  build: {outDir: 'dist', rollupOptions: {input: {catalog: 'index.html', auth: 'auth-preview.html'}}},
  test: {environment: 'jsdom', include: ['frontend/**/*.test.{js,jsx}'], restoreMocks: true},
}));
