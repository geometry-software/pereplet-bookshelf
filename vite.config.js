import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  base: './',
  publicDir: false,
  server: {
    host: '127.0.0.1', port: 4175, strictPort: true,
    fs: {deny: [
      '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
      '**/credentials/**', '**/supabase/**', '**/telegram-bot/**', '**/scripts/**', '*.secrets',
    ]},
  },
  build: {outDir: 'dist', rollupOptions: {input: {catalog: 'index.html', auth: 'auth-preview.html'}}},
  test: {environment: 'jsdom', include: ['frontend/**/*.test.{js,jsx}'], restoreMocks: true},
});
