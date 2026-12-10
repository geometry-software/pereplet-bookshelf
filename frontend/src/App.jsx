import {useEffect} from 'react';
import {HashRouter,Navigate,Route,Routes} from 'react-router-dom';
import useAccount from './hooks/useAccount';
import useDistricts from './hooks/useDistricts';
import useWelcomeTextAlignment from './hooks/useWelcomeTextAlignment';
import LoginScreen from './components/LoginScreen';
import Catalog from './components/Catalog';
import ClubRegistration from './components/ClubRegistration';
import AdminUsers from './components/AdminUsers';
import {Footer} from './components/Brand';
function AccountApp() {
 const account=useAccount();
 useWelcomeTextAlignment(!account.ready&&!account.authenticated);
 const districts=useDistricts(account.authenticated?account.user.id:null);
 useEffect(()=>{if(account.ready&&/(?:index|auth-preview)\.html$/.test(location.pathname))history.replaceState(null,'',new URL('.',location.href).pathname+location.hash);},[account.ready]);
 return <><main className={account.ready?'catalog-main':'auth-main'}>{account.ready?<Routes>
  <Route path="/" element={<Catalog key={account.user.id} {...account} districts={districts}/>}/>
  <Route path="/admin" element={account.isAdmin?<AdminUsers/>:<Navigate to="/" replace/>}/>
  <Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes>:account.authenticated?<ClubRegistration key={account.user.id} profile={account.profile} districts={districts} onComplete={account.updateProfile}/>:<LoginScreen loading={account.loading} error={account.error}/>}</main><Footer/></>;
}
export default function App(){return <HashRouter><AccountApp/></HashRouter>;}
