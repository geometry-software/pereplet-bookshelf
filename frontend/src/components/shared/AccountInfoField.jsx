import DisclosureField from '../ui/DisclosureField';
import Icon from '../ui/Icons';
const points=[
 {icon:'user',title:'Создание профиля',text:'При первом визите создаётся гостевой идентификатор. После подтверждения кода из Telegram сохраняются имя, фамилия, логин и фотография Telegram. Вы выбираете имя участника и байрру. Доступ к функциям клуба открывается после подтверждения администратором.'},
 {icon:'auth',title:'Авторизация',text:'Для входа используется одноразовый код из Telegram, затем сессия Supabase Auth. Пароль от Telegram не запрашивается. Данные сессии сохраняются в браузере, чтобы вход сохранялся после обновления страницы. Кнопка «выйти» завершает сессию на этом устройстве.'},
 {icon:'data',title:'Хранение данных',text:'В Supabase хранятся профиль, фотография, выбранный байрру, книги, лайки и история действий. При первом визите может сохраняться приблизительное местоположение по IP: город, регион и страна. Сам IP и точные координаты в профиле не сохраняются; браузер не запрашивает геолокацию. Для определения местоположения сервер обращается к IPWhois.'},
 {icon:'info',title:'Использование данных и сторонние сервисы',text:'Сведения используются для работы книжного клуба: показа книг, связи с владельцами и управления участниками. PEREPLET не ставит целью продавать данные или передавать их для маркетинга. Приложение использует Telegram, Supabase, GitHub Pages и IPWhois. Обработка информации в этих сервисах регулируется их собственными правилами; PEREPLET не управляет их инфраструктурой и обработкой за пределами описанных функций.'},
];
export default function AccountInfoField({open,onOpenChange}){
 return <DisclosureField label="Об авторизации и данных" className="account-info-tracker" wrapperClassName="account-info-field" open={open} onOpenChange={onOpenChange}>
  <div className="member-accordion-content account-info-content"><ul>{points.map(point=><li key={point.title}><Icon name={point.icon}/><p><strong>{point.title}.</strong> {point.text}</p></li>)}</ul></div>
 </DisclosureField>;
}
