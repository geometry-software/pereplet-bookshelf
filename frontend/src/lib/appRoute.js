export function restoredAppPath(href,base='/') {
 const url=new URL(href),prefix=base.endsWith('/')?base:base+'/';
 let route=url.searchParams.get('__route');
 if(!route&&url.hash.startsWith('#/'))route=url.hash.slice(1);
 if(!route)return null;
 if(!route.startsWith('/')||route.startsWith('//'))return prefix;
 if(route==='/admin')route='/users';
 const target=new URL(prefix.replace(/\/$/,'')+route,url.origin);
 if(target.origin!==url.origin||!target.pathname.startsWith(prefix))return prefix;
 return target.pathname+target.search+target.hash;
}
export function restoreAppRoute(){
 const path=restoredAppPath(window.location.href,import.meta.env.BASE_URL);
 if(path)window.history.replaceState(null,'',path);
}
