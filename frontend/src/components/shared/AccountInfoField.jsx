import DisclosureField from '../ui/DisclosureField';
import Icon from '../ui/Icons';
const points=[
 {icon:'user',title:'Создание профиля',text:'Имя, логин и фото берутся из Telegram. Вы выбираете имя в клубе и байрру. Полный доступ открывает администратор.'},
 {icon:'auth',title:'Авторизация',text:'Вход — по одноразовому коду из Telegram, без пароля. Сессия сохраняется в браузере до выхода из аккаунта.'},
 {icon:'data',title:'Хранение данных',text:'Профиль, фото, книги, лайки и история хранятся в Supabase. При первом визите может сохраняться примерный город по IP — без самого IP и точных координат.'},
 {icon:'info',title:'Технологии',text:'Интерфейс — React и React Router на JavaScript/JSX, иконки — Lucide. Сборка — Vite; PWA и кеш оболочки — vite-plugin-pwa и service worker. Supabase предоставляет PostgreSQL, Auth, приватный Storage для аватаров и Realtime; доступ контролируют RLS и серверные функции. Вход работает через Telegram Bot API и Supabase Edge Functions. Сайт размещён на GitHub Pages по HTTPS; примерное местоположение определяет IPWhois. Проверки запросов данных — Vitest, PNG-иконки готовит Sharp. PEREPLET не ставит целью продавать данные или передавать их для маркетинга. Обработка информации сторонними сервисами регулируется их правилами.'},
];
export default function AccountInfoField({open,onOpenChange}){
 return <DisclosureField label="Конфиденциальность данных" className="account-info-tracker" wrapperClassName="account-info-field" open={open} onOpenChange={onOpenChange}>
  <div className="member-accordion-content account-info-content"><ul>{points.map(point=><li key={point.title}><Icon name={point.icon}/><p><strong>{point.title}.</strong> {point.text}</p></li>)}</ul></div>
 </DisclosureField>;
}
