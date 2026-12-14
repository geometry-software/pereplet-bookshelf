import {useId} from 'react';
import useMotionPreference from '../../hooks/useMotionPreference';

// Explicit page outlines keep the binding fixed and lift the free edge above the book.
// Every outline uses the same commands so SVG can interpolate the sheet smoothly.
const outlines=[
 'M36 6 L66 1 L66 37 L36 42 Z',
 'M36 6 L66 1 L66 37 L36 42 Z',
 'M36 6 L53 -12 L53 24 L36 42 Z',
 'M36 6 L36 -18 L36 18 L36 42 Z',
 'M36 6 L19 -12 L19 24 L36 42 Z',
 'M36 6 L6 1 L6 37 L36 42 Z',
 'M36 6 L6 1 L6 37 L36 42 Z',
];
export default function LoaderBook(){
 const {reduced}=useMotionPreference();
 const paperId='loader-paper-'+useId().replace(/[^a-z0-9_-]/gi,'');
 return <span className="loader-book" aria-hidden="true">
  <span className="loader-book-left"/><span className="loader-book-right"/>
  <svg className={`loader-turning-page${reduced?' is-reduced':''}`} viewBox="0 -20 72 68" focusable="false">
   <defs><linearGradient id={paperId} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#e2e8db"/><stop offset=".45" stopColor="#fffdf2"/><stop offset="1" stopColor="#f2f2e4"/></linearGradient></defs>
   <path className="loader-paper" d={outlines[0]} fill={`url(#${paperId})`} stroke="#b8ceca" strokeWidth=".65" strokeLinejoin="round">
    {!reduced&&<><animate attributeName="d" values={outlines.join(';')} keyTimes="0;.08;.3;.46;.62;.8;1" calcMode="spline" keySplines=".4 0 .6 1;.4 0 .6 1;.4 0 .6 1;.4 0 .6 1;.4 0 .6 1;0 0 1 1" dur="2.4s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.08;.78;.86;1" dur="2.4s" repeatCount="indefinite"/></>}
   </path>
  </svg>
 </span>;
}
