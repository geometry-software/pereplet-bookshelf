import useTelegramLogin from '../../../hooks/useTelegramLogin';
const CODE_LENGTH=6;
export default function TelegramRegistration(props){
 const {loading,error,paused}=props;
 const {signedIn,requested,challenge,expired,requestDisabled,requestLabel,showCodeCard,message,invalid,codeError,openBot,prepare,input,digits,code,busy,focused,caret,syncCaret,setFocused,setCaret,setCode,setInvalid,verify}=useTelegramLogin(props);
 return <div className="telegram-login">
  {challenge&&!expired&&!requestDisabled?<a className="telegram-connect" href={challenge.url} rel="noreferrer" onClick={openBot}><span className="telegram-button-label">{requestLabel}</span></a>:<button className="telegram-connect" type="button" disabled={requestDisabled} onClick={()=>prepare(requested)}><span className="telegram-button-label">{requestLabel}</span></button>}
  {showCodeCard&&<div className="telegram-code-group"><label className="field-label" htmlFor="login-code">Введите код из Telegram</label><form className="login-code-card" noValidate onSubmit={event=>{event.preventDefault();if(code.length!==CODE_LENGTH){setInvalid('Введите код полностью.');return;}verify(code);}}>
   <div className="telegram-code-field">
    <input ref={input} className="input-field" id="login-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={CODE_LENGTH} placeholder="000000" value={code} disabled={busy||loading||expired||!challenge||paused} aria-describedby={[expired?'code-hint':null,message?'auth-message':null].filter(Boolean).join(' ')||undefined} aria-invalid={codeError} onFocus={event=>{setFocused(true);syncCaret(event);}} onSelect={syncCaret} onKeyUp={syncCaret} onClick={event=>{const rect=digits.current?.getBoundingClientRect();if(rect?.width){const position=Math.max(0,Math.min(code.length,Math.round((event.clientX-rect.left)/(rect.width/CODE_LENGTH))));event.currentTarget.setSelectionRange(position,position);setCaret(position);}}} onBlur={()=>setFocused(false)} onChange={event=>{const value=event.target.value.replace(/\D/g,'').slice(0,CODE_LENGTH);setCode(value);setCaret(Math.min(value.length,event.target.selectionStart??value.length));setInvalid('');if(value.length===CODE_LENGTH)verify(value);}}/>
    <span ref={digits} className="telegram-code-digits" aria-hidden="true">{Array.from({length:CODE_LENGTH},(_,index)=><span key={index} className={`code-digit ${index<code.length?'filled':'empty'}`}>{code[index]||'0'}</span>)}{focused&&!busy&&<span className="telegram-code-caret" style={{'--code-caret':caret}}/>}</span>
   </div>
  </form></div>}
  {(message||expired)&&<div className="auth-feedback">
   {expired&&<p id="code-hint" className="code-warning" role="status">Время истекло. Нажмите «запросить код повторно», чтобы получить новую ссылку.</p>}
   {message&&<p id="auth-message" className={invalid||error?'error':signedIn.current?'success':''} role={invalid||error?'alert':'status'} aria-live="polite">{message}</p>}
  </div>}
 </div>;
}
