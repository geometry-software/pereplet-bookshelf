import {useState} from 'react';
import {BrandIdentity} from './Brand';
import TelegramRegistration from './TelegramRegistration';
import LoginLoader from './LoginLoader';
export default function LoginScreen({loading,error}) {
 const [verifying,setVerifying]=useState(false);
 return <><section className="auth-screen" aria-labelledby="welcome-title">
  <p className="welcome-caption">добро пожаловать в</p>
  <BrandIdentity titleId="welcome-title"/>
  <TelegramRegistration loading={loading} error={error} onVerifyingChange={setVerifying}/>
 </section><LoginLoader active={verifying||loading} verifying={verifying}/></>;
}
