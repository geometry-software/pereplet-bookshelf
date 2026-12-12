import TelegramAvatar from './TelegramAvatar';
export default function TelegramProfileField({profile}){
 const name=[profile.telegram_first_name,profile.telegram_last_name].filter(Boolean).join(' ')||'—';
 const account=(profile.telegram_username||profile.username||'').replace(/^@/,'');
 return <div className="input-field-group telegram-profile-group" role="group" aria-labelledby="telegram-profile-label">
  <div id="telegram-profile-label" className="field-label">Профиль Telegram</div>
  <div className="telegram-profile-field">
   <TelegramAvatar profile={profile} size={92}/>
   <dl className="telegram-profile-values"><div><dt>Имя в Telegram</dt><dd>{name}</dd></div><div><dt>Аккаунт</dt><dd>{account?'@'+account:'—'}</dd></div></dl>
  </div>
 </div>;
}
