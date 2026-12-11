import {useId} from 'react';
import shelfSprites from '../../../assets/catalog-shelf-sprites.png';

const colors = ['#285f64','#b64f32','#6c793e','#cf962f','#dfc992','#576d96','#853e59'];
const lettering = [
 {family:'Georgia, serif',weight:700,horizontal:true},
 {family:'Georgia, serif',style:'italic',size:11},
 {family:'Arial, sans-serif',weight:700,uppercase:true,size:8},
 {family:'Courier New, monospace',weight:700,size:8},
 {family:'Georgia, serif',style:'italic',horizontal:true},
];
// Tint from luminance, retaining the painted texture instead of shifting similar hues.
const tintMatrix = hex => {
 const channels=[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)/255);
 return channels.map(channel=>`.1063 .3576 .0361 0 ${channel*.72-.13}`).join(' ')+' 0 0 0 1 0';
};
const titleLines = title => title.split(/\s+/).reduce((lines,word)=>{
 if(lines.length&&lines.at(-1).length+word.length<11)lines[lines.length-1]+=' '+word;
 else lines.push(word);
 return lines;
},[]);
const seedFor = value => [...value].reduce((seed,letter)=>(seed*31+letter.charCodeAt(0))>>>0,7);
const spineTitle = title => {
 if(/^The God of Small Things(?:\s*[,—–-]|$)/i.test(title.trim()))return 'The God of Small Things';
 if(/^Harry Potter\b/i.test(title))return 'HARRY POTTER';
 const words=title.split(',')[0].trim().split(/\s+/);
 if(words.length<=3)return words.join(' ');
 const short=words.slice(0,3);
 const connective=/^(?:в|во|на|и|с|со|к|ко|о|об|обо|от|до|для|из|за|под|над|по|при|без|у|а|но|или|the|a|an|and|or|of|in|on|to|for|with|&|e|de|do|da|dos|das|em)$/i;
 while(short.length>1&&connective.test(short.at(-1).replace(/[.,:;!?]/g,'')))short.pop();
 return short.join(' ').replace(/[,:;–—-]+$/,'').trim();
};

const ornamentPaths = [
 'M-1 7 Q1 0 0-9 M0 2 Q-7 1-6-4 Q-1-4 0 2 M0-2 Q7-3 6-7 Q1-7 0-2 M0 6 Q6 5 5 1 Q1 1 0 6',
 'M0-8 L1.8-2 7 0 1.8 1.6 0 8-1.8 1.6-7 0-1.8-2 Z M-9-6 h1 M8 6 h1',
 'M0-8 L6 0 0 8-6 0 Z M0-4 L3 0 0 4-3 0 Z M-11 0 H-8 M8 0 H11',
 'M3-8 A8 8 0 1 0 3 8 A9 9 0 0 1 3-8 Z M8-5 v4 M6-3 h4',
 'M0-2 C-8-12-11-1-3 1 C-12 6-2 12 0 4 C2 12 12 6 3 1 C11-1 8-12 0-2 Z M0 0 a1.5 1.5 0 1 0 .1 0',
 'M-10-5 Q-5-10 0-5 T10-5 M-10 1 Q-5-4 0 1 T10 1 M-10 7 Q-5 2 0 7 T10 7',
 'M0-5 Q-5-9-10-6 V6 Q-5 3 0 7 Q5 3 10 6 V-6 Q5-9 0-5 V7 M-7-2 L-3-1 M3-1 L7-2',
 'M-4-2 a4 4 0 1 0 0-8 a4 4 0 1 0 0 8 L-4 8 H0 V5 H-4 M-5-7 h2',
 'M0-5 a5 5 0 1 0 .1 0 M0-8 v-3 M8 0 h3 M0 8 v3 M-8 0 h-3 M6-6 l2-2 M6 6 l2 2 M-6 6 l-2 2 M-6-6 l-2-2',
];
function SpineOrnament({kind,width,height,ink}) {
 const variation=Math.floor(kind/ornamentPaths.length);
 return <g data-spine-ornament={kind} transform={`translate(${width/2} ${height-23})`} fill="none" stroke={ink} strokeWidth=".8" strokeLinecap="round" strokeLinejoin="round" opacity=".8" aria-hidden="true">
  <path d={ornamentPaths[kind%ornamentPaths.length]}/>
  {variation>0&&<path d={`M-11 ${10+variation*.2} H11 M-11 ${-11-variation*.2} H11`} strokeWidth=".45"/>}
 </g>;
}

export default function Bookshelf({books}) {
 const id=useId().replace(/[^a-z0-9_-]/gi,'');
 // Keep each book's appearance and place stable when its availability changes.
 const ordered=[...books].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
 const eligible=ordered.map((book,index)=>({book,index})).filter(({book,index})=>!lettering[index%lettering.length].horizontal||titleLines(spineTitle(book.title)).length<=3);
 const count=Math.min(Math.round(ordered.length*.45),eligible.length);
 const ornaments=new Map(Array.from({length:count},(_,i)=>[eligible[Math.floor((i+.5)*eligible.length/count)].book.id,i]));
 const rows=Array.from({length:Math.max(1,Math.ceil(ordered.length/10))},(_,index)=>ordered.slice(index*10,index*10+10));
 return <div className="catalog-shelf-illustration">
  <svg viewBox={`0 0 600 ${rows.length*180}`} role="img" aria-label={`Книжная полка: ${ordered.length?ordered.map(book=>book.title).join('; '):'пока пусто'}`}>
   <defs>{colors.map((color,index)=><filter key={color} id={`${id}-tint-${index}`} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix type="matrix" values={tintMatrix(color)}/></filter>)}</defs>
   {rows.map((row,rowIndex)=>{
    const specs=row.map(book=>{const seed=seedFor(book.id);return {book,seed,width:36+seed%23,height:105+seed%30};});
    const naturalWidth=specs.reduce((sum,item)=>sum+item.width,0);
    const scale=Math.min(1,480/Math.max(1,naturalWidth));
    // Overlap the transparent painted edges so the visible covers touch.
    const total=naturalWidth*scale*.92+(specs.at(-1)?.width||0)*scale*.08;let x=(600-total)/2;
    return <g key={rowIndex} transform={`translate(0 ${rowIndex*180})`}>
     <ellipse cx="300" cy="160" rx="246" ry="5" fill="#775a38" opacity=".08"/>
     {specs.map(({book,seed,width:originalWidth,height},index)=>{
      const width=originalWidth*scale,finish=(rowIndex*10+index)%colors.length;
      const font=lettering[(rowIndex*10+index)%lettering.length];
      const title=font.uppercase?spineTitle(book.title).toUpperCase():spineTitle(book.title);
      const lines=titleLines(title);
      const ornament=ornaments.get(book.id);
      const decorated=ornament!==undefined;
      const ink=finish===4?'#4a4b32':'#fff0cf';
      const left=x;x+=width*.92;
      return <g key={book.id} transform={`translate(${left} ${149-height})`}>
       <title>{book.title}</title>
       <svg width={width} height={height} viewBox="530 12 187 827" preserveAspectRatio="none">
        <image href={shelfSprites} width="1254" height="1254" filter={`url(#${id}-tint-${finish})`}/>
       </svg>
       <text transform={font.horizontal?`translate(${width/2} ${height/2-(lines.length-1)*5.5})`:`translate(${width/2} ${height/2}) rotate(-90)`} textAnchor="middle" dominantBaseline="central" fill={ink} fontFamily={font.family} fontStyle={font.style} fontWeight={font.weight||400} fontSize={font.horizontal?8:font.size} textLength={font.horizontal?undefined:Math.min(height-(decorated?74:49),title.length*(font.size||8)*.52)} lengthAdjust="spacingAndGlyphs">
        {font.horizontal?lines.map((line,lineIndex)=><tspan key={lineIndex} x="0" dy={lineIndex?11:0} textLength={Math.min(width-9,line.length*4.5)} lengthAdjust="spacingAndGlyphs">{line+(lineIndex<lines.length-1?' ':'')}</tspan>):title}
       </text>
       {decorated&&<SpineOrnament kind={ornament} width={width} height={height} ink={ink}/>}
      </g>;
     })}
     <svg x="45" y="146" width="510" height="28" viewBox="20 1016 1220 96" preserveAspectRatio="none">
      <image href={shelfSprites} width="1254" height="1254"/>
     </svg>
    </g>;
   })}
  </svg>
 </div>;
}
