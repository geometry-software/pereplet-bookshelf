import logo from '../../../assets/logo-book.png';
export function Logo(){return <span className="logo-frame"><svg className="logo" viewBox="170 576 920 678" role="img" aria-label="логотип с книгой"><image href={logo} width="1254" height="1254"/></svg></span>;}
export function BrandIdentity({titleId}) {
 return <div className="brand-identity"><Logo/><h1 id={titleId} className="brand-wordmark"><span>pereplet</span><span>bookshelf</span></h1></div>;
}
export default function Brand({children}){return <header><BrandIdentity/>{children}</header>;}
export function Footer(){return <footer className="site-credit"><span className="site-credit-text">pereplet © {new Date().getFullYear()}</span></footer>;}
