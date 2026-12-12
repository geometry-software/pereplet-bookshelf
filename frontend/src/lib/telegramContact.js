import {normalizeTelegram} from './books';

export function profileTelegramUrl(value=''){
 const clean=value.trim();
 if(!clean||/\s/.test(clean))return null;
 const normalized=normalizeTelegram(/^[a-z0-9_]+$/i.test(clean)?'@'+clean:clean);
 if(!normalized)return null;
 const url=new URL(normalized),username=url.pathname.replace(/^\/|\/$/g,'');
 if(url.search||url.hash||!/^[a-z0-9_]{1,64}$/i.test(username))return null;
 return 'https://t.me/'+username;
}

export function telegramContactError(value=''){
 const clean=value.trim();
 if(!clean)return 'введите логин telegram';
 if(/\s/.test(clean))return 'уберите пробелы внутри логина';
 if(!profileTelegramUrl(clean))return 'латиница, цифры и _; ссылка t.me';
 return '';
}
