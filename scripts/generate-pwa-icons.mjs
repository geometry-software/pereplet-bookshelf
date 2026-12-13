import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,readFile} from 'node:fs/promises';
const fontConfigDir=await mkdtemp(join(tmpdir(),'pereplet-fonts-'));
const fontConfig=join(fontConfigDir,'fonts.conf');
await writeFile(fontConfig,`<fontconfig><dir>${fileURLToPath(new URL('../assets/fonts/',import.meta.url))}</dir><cachedir>${fontConfigDir}</cachedir></fontconfig>`);
process.env.FONTCONFIG_FILE=fontConfig;
const {default:sharp}=await import('sharp');
const source=await readFile(new URL('../assets/logo-book.png',import.meta.url));
const fontfile=fileURLToPath(new URL('../assets/fonts/kirang-haerang-wordmark.ttf',import.meta.url));
const output=new URL('../public/icons/',import.meta.url);
await mkdir(output,{recursive:true});
const wordmark=await sharp({text:{text:'<span foreground="#333333">pereplet\nBookShelf</span>',font:'BM Kirang Haerang 64',fontfile,align:'centre',width:350,height:128,rgba:true}}).png().toBuffer();
function iconSvg(maskable=false){
 const width=maskable?250:390,height=width*678/920,titleWidth=maskable?260:350,titleHeight=maskable?96:128;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#f8f5ef"/><image href="data:image/png;base64,${wordmark.toString('base64')}" x="${(512-titleWidth)/2}" y="${maskable?112:60}" width="${titleWidth}" height="${titleHeight}"/><svg x="${(512-width)/2}" y="${maskable?224:200}" width="${width}" height="${height}" viewBox="170 576 920 678"><image href="data:image/png;base64,${source.toString('base64')}" width="1254" height="1254"/></svg></svg>`;
}
for(const [name,size,maskable] of [['icon-192.png',192,false],['icon-512.png',512,false],['icon-maskable-512.png',512,true],['apple-touch-icon.png',180,false],['favicon-32.png',32,false]]){
 await sharp(Buffer.from(iconSvg(maskable))).resize(size,size).png().toFile(fileURLToPath(new URL(name,output)));
 console.log(`Created ${name} (${size}×${size})`);
}
