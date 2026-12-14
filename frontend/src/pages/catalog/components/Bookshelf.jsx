import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import useMotionPreference from '../../../hooks/useMotionPreference';
import shelfSprites from '../../../../../assets/catalog-shelf-sprites.png';

const colors = ['#285f64','#b64f32','#6c793e','#cf962f','#dfc992','#576d96','#853e59'];
const lettering = [
 {family:'Georgia, serif',weight:700,size:9},
 {family:'Georgia, serif',style:'italic',size:11},
 {family:'Arial, sans-serif',weight:700,uppercase:true,size:8},
 {family:'Courier New, monospace',weight:700,size:8},
 {family:'Georgia, serif',style:'italic',size:9},
];
// Tint from luminance, retaining the painted texture instead of shifting similar hues.
const tintMatrix = hex => {
 const channels=[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)/255);
 return channels.map(channel=>`.1063 .3576 .0361 0 ${channel*.72-.13}`).join(' ')+' 0 0 0 1 0';
};
const seedFor = value => [...value].reduce((seed,letter)=>(seed*31+letter.charCodeAt(0))>>>0,7);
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

function shelfTitle(title){
 const clean=title.replace(/\s+/g,' ').trim();
 if(/^The God of Small Things(?:\s*[,—–-]|$)/i.test(clean))return 'The God of Small Things';
 if(/^Harry Potter\b/i.test(clean))return 'HARRY POTTER';
 const words=clean.split(',')[0].split(' ');
 if(words.length<=3)return words.join(' ');
 const short=words.slice(0,3),connective=/^(?:в|во|на|и|с|со|к|ко|о|об|от|до|для|из|за|под|над|по|при|без|у|а|но|или|the|a|an|and|or|of|in|on|to|for|with|&|e|de|do|da|dos|das|em)$/i;
 while(short.length>1&&connective.test(short.at(-1)))short.pop();
 return short.join(' ').replace(/[,:;–—-]+$/,'').trim();
}
function SpineTitle({title,width,height,font,ink,decorated}){
 const short=shelfTitle(title);
 const full=font.uppercase?short.toUpperCase():short;
 const node=useRef(null),[label,setLabel]=useState(full);
 const available=Math.max(8,height-(decorated?64:24));
 useLayoutEffect(()=>{
  let alive=true;
  const fit=()=>{
   if(!alive)return;
   const text=node.current,letters=Array.from(full);
   const measure=value=>{
    text.textContent=value;
    return typeof text.getComputedTextLength==='function'?text.getComputedTextLength():Array.from(value).reduce((sum,char)=>sum+(/[MWЖШЩ]/.test(char)?.85:/[ilI.,' ]/.test(char)?.3:.56)*font.size,0);
   };
   let result=full;
   if(measure(full)>available){
    let low=0,high=letters.length;
    while(low<high){const middle=Math.ceil((low+high)/2);if(measure(letters.slice(0,middle).join('').trimEnd()+'…')<=available)low=middle;else high=middle-1;}
    result=letters.slice(0,low).join('').trimEnd()+'…';
   }
   text.textContent=result;setLabel(result);
  };
  fit();document.fonts?.ready.then(fit);
  return()=>{alive=false;};
 },[full,available,font]);
 return <text ref={node} data-spine-title transform={`translate(${width/2} ${height/2}) rotate(-90)`} textAnchor="middle" dominantBaseline="central" fill={ink} fontFamily={font.family} fontStyle={font.style} fontWeight={font.weight||400} fontSize={font.size}>{label}</text>;
}
function BookSpine({book,width,height,index,id,ornament}){
 const finish=index%colors.length,font=lettering[index%lettering.length],ink=finish===4?'#4a4b32':'#fff0cf';
 return <g data-spine-content transform={`translate(${-width} ${-height})`}>
  <title>{book.title}</title>
  <svg width={width} height={height} viewBox="530 12 187 827" preserveAspectRatio="none"><image href={shelfSprites} width="1254" height="1254" filter={`url(#${id}-tint-${finish})`}/></svg>
  <SpineTitle title={book.title} {...{width,height,font,ink}} decorated={ornament!==undefined}/>
  {ornament!==undefined&&<SpineOrnament kind={ornament} {...{width,height,ink}}/>}
 </g>;
}
const SHELF_Y=150;
export default function Bookshelf({books,loading=false,onOpen}) {
 const {reduced}=useMotionPreference(),played=useRef(false);
 const id=useId().replace(/[^a-z0-9_-]/gi,'');
 const ordered=[...books].sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id)).slice(0,15);
 const lastId=ordered.at(-1)?.id;
 const [fallId,setFallId]=useState(null),[settled,setSettled]=useState(false);
 const motion=useRef(null);
 useEffect(()=>{
  if(loading||!lastId||fallId)return;
  let alive=true,removeLoad=()=>{};
  const ready=()=>{if(alive)setFallId(current=>current??lastId);};
  const image=new Image();image.src=shelfSprites;
  if(typeof image.decode!=='function')ready();
  else {
   const page=document.readyState==='complete'?Promise.resolve():new Promise(resolve=>{const loaded=()=>resolve();window.addEventListener('load',loaded,{once:true});removeLoad=()=>window.removeEventListener('load',loaded);});
   Promise.all([page,image.decode().catch(()=>{}),document.fonts?.ready]).then(ready);
  }
  return()=>{alive=false;removeLoad();};
 },[loading,lastId,fallId]);
 const bottomId=ordered.some(book=>book.id===fallId)?fallId:lastId;
 useEffect(()=>{
  if(!fallId||!bottomId)return;
  if(reduced){setSettled(true);return;}
  if(settled){if(!played.current)setSettled(false);return;}
  let fallback;
  const animation=motion.current,finish=()=>setSettled(true);
  animation?.addEventListener('endEvent',finish);
  const timer=setTimeout(()=>{
   played.current=true;
   if(animation?.beginElement){animation.beginElement();fallback=setTimeout(finish,1250);}
   else finish();
  },2000);
  return()=>{clearTimeout(timer);clearTimeout(fallback);animation?.removeEventListener('endEvent',finish);};
 },[fallId,settled,bottomId,reduced]);
 const count=Math.round(ordered.length*.45);
 const ornaments=new Map(Array.from({length:count},(_,i)=>[ordered[Math.floor((i+.5)*ordered.length/count)].id,i]));
 const rows=[ordered];
 let shelfWidth=600;
 const layouts=rows.map((row,rowIndex)=>{
  const specs=row.map(book=>({book,index:ordered.indexOf(book),width:36+seedFor(book.id)%23,height:105+seedFor(book.id)%30}));
  const bottom=specs.find(item=>item.book.id===bottomId);
  const upright=specs.filter(item=>item!==bottom);
  const uprightWidth=upright.reduce((sum,item,index)=>sum+item.width*(index===upright.length-1?1:.92),0);
  const stackWidth=bottom?bottom.height:0;
  const naturalWidth=uprightWidth+(bottom?bottom.width+stackWidth:0);
  shelfWidth=Math.max(600,naturalWidth+120);
  const scale=1,left=(shelfWidth-naturalWidth)/2;
  let x=left;
  const positions=new Map();
  upright.forEach(item=>{positions.set(item.book.id,{x:x+item.width*scale,y:SHELF_Y,pose:'upright'});x+=item.width*scale*.92;});
  const stackX=left+(uprightWidth+(bottom?.width||0))*scale;
  if(bottom)positions.set(bottom.book.id,{x:stackX+(stackWidth-bottom.height)*scale/2,y:SHELF_Y,pose:settled?'horizontal':'falling',level:'bottom'});
  return {specs,positions,scale,rowIndex};
 });
 // Reserve the tallest possible spine, even before loading or with an empty shelf.
 const shelfTop=SHELF_Y-134;
 return <div className={`catalog-shelf-illustration${onOpen?' is-interactive':''}`} role={onOpen?'button':undefined} tabIndex={onOpen?0:undefined} aria-label={onOpen?'Увеличить книжную полку':undefined} aria-haspopup={onOpen?'dialog':undefined} onClick={onOpen} onKeyDown={onOpen?event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onOpen();}}:undefined} style={{'--shelf-width':`${shelfWidth*.525}px`,'--shelf-aspect':`${shelfWidth} / ${180-shelfTop+36}`}}>
  <svg preserveAspectRatio="xMidYMax meet" viewBox={`0 ${shelfTop} ${shelfWidth} ${180-shelfTop}`} role="img" aria-label={`Книжная полка: ${ordered.length?ordered.map(book=>book.title).join('; '):'пока пусто'}`}>
   <defs>{colors.map((color,index)=><filter key={color} id={`${id}-tint-${index}`} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix type="matrix" values={tintMatrix(color)}/></filter>)}</defs>
   {layouts.map(({specs,positions,scale,rowIndex})=><g key={rowIndex} transform={`translate(0 ${rowIndex*180})`}>
    <ellipse cx={shelfWidth/2} cy="160" rx={(shelfWidth-108)/2} ry="5" fill="#775a38" opacity=".08"/>
    {specs.map(item=>{
     const position=positions.get(item.book.id),width=item.width*scale,height=item.height*scale;
     const bottom=position.level==='bottom';
     return <g key={item.book.id} data-shelf-book={item.book.id} data-shelf-orientation={position.pose} data-stack-level={position.level} data-spine-width={width} data-spine-height={height} transform={`translate(${position.x} ${position.y})`} opacity={position.hidden?0:1}>
      <g transform={`rotate(${position.pose==='horizontal'?90:0})`}>
       {bottom&&!settled&&<animateTransform ref={motion} attributeName="transform" type="rotate" values="0;12;90;86;90" keyTimes="0;.25;.72;.86;1" calcMode="spline" keySplines=".42 0 1 1;.42 0 1 1;0 0 .58 1;.42 0 1 1" dur="1.25s" begin="indefinite" fill="freeze"/>}
       <BookSpine {...item} {...{width,height,id}} ornament={ornaments.get(item.book.id)}/>
      </g>
     </g>;
    })}
    <svg data-shelf-surface x="45" y={SHELF_Y-3.5} width={shelfWidth-90} height="28" viewBox="20 1016 1220 96" preserveAspectRatio="none"><image href={shelfSprites} width="1254" height="1254"/></svg>
   </g>)}
  </svg>
 </div>;
}
