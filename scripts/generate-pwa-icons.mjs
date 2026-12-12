import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
import {mkdir,readFile} from 'node:fs/promises';

// Export the existing logo's book using exactly the crop used by Brand.Logo.
// Keep the source artwork intact; only framing and output sizes differ.
const source=await readFile(new URL('../assets/logo-book.png',import.meta.url));
const output=new URL('../public/icons/',import.meta.url);
await mkdir(output,{recursive:true});
const background='#f5f1e8';
function iconSvg(maskable=false){
 const width=maskable?320:420,height=width*678/920;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="${background}"/><svg x="${(512-width)/2}" y="${(512-height)/2}" width="${width}" height="${height}" viewBox="170 576 920 678"><image href="data:image/png;base64,${source.toString('base64')}" width="1254" height="1254"/></svg></svg>`;
}
for(const [name,size,maskable] of [['icon-192.png',192,false],['icon-512.png',512,false],['icon-maskable-512.png',512,true],['apple-touch-icon.png',180,false],['favicon-32.png',32,false]]){
 await sharp(Buffer.from(iconSvg(maskable))).resize(size,size).png().toFile(fileURLToPath(new URL(name,output)));
 console.log(`Created ${name} (${size}×${size})`);
}
