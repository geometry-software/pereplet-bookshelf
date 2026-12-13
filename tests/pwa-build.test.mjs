import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import sharp from 'sharp';
const base='/pereplet-bookshelf/';
test('production manifest launches inside the GitHub Pages project and uses valid PNG icons',async()=>{
 const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'));
 assert.equal(manifest.scope,base);assert.equal(manifest.start_url,base);assert.equal(manifest.id,base);
 assert.equal(manifest.display,'standalone');
 for(const icon of manifest.icons){
  const meta=await sharp('dist/'+icon.src).metadata();
  assert.equal(`${meta.width}x${meta.height}`,icon.sizes);
  assert.equal(meta.format,'png');
 }
 assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));
 for(const page of ['index.html','auth-preview.html']){
  const html=await readFile('dist/'+page,'utf8');
  assert.ok(html.includes(`href="${base}manifest.webmanifest"`));
  assert.ok(html.includes(`href="${base}icons/apple-touch-icon.png"`));
 }
});
test('service worker precaches real static assets, excludes the Pages redirect and has no API cache',async()=>{
 const sw=await readFile('dist/sw.js','utf8');
 const entries=[...sw.matchAll(/url:"([^"]+)"/g)].map(match=>match[1]);
 assert.ok(entries.includes('index.html'));
 assert.ok(entries.includes('icons/icon-192.png'));
 assert.ok(entries.includes('icons/icon-512.png'));
 assert.ok(entries.includes('icons/icon-maskable-512.png'));
 for(const path of entries)assert.ok((await stat('dist/'+path)).isFile(),path);
 assert.ok(!entries.includes('404.html'));
 assert.ok(!sw.includes('supabase.co'));
 assert.ok(!sw.includes('telegram.org'));
 assert.ok(sw.includes(`${base}index.html`));
});

test('publishes version metadata outside the service worker precache',async()=>{
 const metadata=JSON.parse(await readFile('dist/version.json','utf8'));const pkg=JSON.parse(await readFile('package.json','utf8'));
 assert.equal(metadata.version,pkg.version);
 const sw=await readFile('dist/sw.js','utf8');assert.ok(!sw.includes('url:"version.json"'));
});
