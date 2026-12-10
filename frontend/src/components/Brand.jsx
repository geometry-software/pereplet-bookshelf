import logo from '../../../assets/logo-book.png';
export function Logo(){return <span className="logo-frame"><img className="logo" src={logo} alt="логотип с книгой"/></span>;}
export function BrandIdentity({titleId}) {
 return <div className="brand-identity"><Logo/><h1 id={titleId} className="brand-wordmark"><span>pereplet</span><span>bookshelf</span></h1></div>;
}
export default function Brand(){return <header><BrandIdentity/></header>;}
export function Footer(){return <footer className="site-credit"><span className="site-credit-text">made by <a href="https://t.me/vera_slastenova" target="_blank" rel="noopener noreferrer">vera_slastenova</a> 2026</span></footer>;}
