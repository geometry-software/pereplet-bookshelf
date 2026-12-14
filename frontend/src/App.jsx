import {useEffect} from 'react';
import {loadTelegramAvatar,setAvatarOwner} from './lib/telegramAvatarCache';
import {BrowserRouter,Navigate,Route,Routes,useNavigate} from 'react-router-dom';
import useAccount from './hooks/useAccount';
import useDistricts from './hooks/useDistricts';
import LoginScreen from './pages/auth/LoginScreen';
import LoginLoader from './components/shared/LoginLoader';
import Catalog from './pages/catalog/Catalog';
import ClubRegistration from './pages/auth/components/ClubRegistration';
import AdminUsers from './pages/participants/AdminUsers';
import {BrandIdentity} from './components/shared/Brand';
function AccountApp() {
 const account=useAccount();
 const navigate=useNavigate();
 useEffect(()=>{if(account.blocked||account.deleted)navigate('/',{replace:true});},[account.blocked,account.deleted,navigate]);
 useEffect(()=>{
  if(account.loading)return;
  setAvatarOwner(account.authenticated?account.user?.id:null);
  if(account.authenticated&&account.profile)void loadTelegramAvatar(account.profile);
 },[account.loading,account.authenticated,account.user?.id,account.profile?.user_id,account.profile?.avatar_path,account.profile?.avatar_captured_at]);
 const districts=useDistricts(account.authenticated?account.user.id:null);
 if(account.loading)return <LoginLoader active label="Проверяем вход…"/>;
 if(account.blocked||account.deleted)return <main className="auth-main"><section className="auth-screen"><BrandIdentity/><p className="blocked-access" role="status">{account.deleted?'Ваш аккаунт удалён администратором.': 'Ваш аккаунт заархивирован. Обратитесь к администратору.'}</p><button type="button" onClick={()=>window.location.reload()}>обновить</button></section></main>;
 return <><main className={account.ready?'catalog-main':'auth-main'}>{account.ready?<Routes>
  <Route element={<Catalog key={account.user.id} {...account} districts={districts}/>}>
   <Route index element={null}/>
   <Route path="/users" element={account.isAdmin?<AdminUsers/>:<Navigate to="/" replace/>}/>
  </Route>
  <Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes>:account.authenticated?<ClubRegistration key={account.user.id} profile={account.profile} districts={districts} onComplete={account.updateProfile} visitor={account.visitor}/>:<LoginScreen loading={account.loading} error={account.error} notice={account.accessNotice} visitor={account.visitor}/>}</main></>;
}
export default function App(){return <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/,'')||'/'}><AccountApp/></BrowserRouter>;}
