import {useState} from 'react';
import Dialog from '../../components/ui/Dialog';
import ButtonGroup from '../../components/ui/ButtonGroup';
export default function InstallInstructions({device,onClose,onInstall}){
 const [language,setLanguage]=useState(()=>navigator.language?.startsWith('ru')?'ru':'en');
 const text=(ru,en)=>language==='ru'?ru:en;
 const steps=device==='apple-mobile'?[
  ['Откройте страницу в Safari','Откройте сайт в Safari, затем нажмите кнопку «'+text('Поделиться','Share')+'» — значок квадрата со стрелкой.'],
  ['Добавьте на главный экран','В списке действий выберите «'+text('На экран Домой','Add to Home Screen')+'». Если пункта не видно, прокрутите список ниже.'],
  ['Завершите установку','Нажмите «'+text('Добавить','Add')+'». Приложение появится на экране вашего устройства.'],
 ]:device==='apple-desktop'?[
  ['Откройте сайт в Safari','Перейдите на страницу приложения в браузере Safari.'],
  ['Добавьте в Dock','В верхнем меню выберите «'+text('Файл','File')+'» → «'+text('Добавить в Dock','Add to Dock')+'».'],
  ['Подтвердите установку','Нажмите «'+text('Добавить','Add')+'». Открывайте приложение из Dock.'],
 ]:[
  ['Откройте сайт в Chrome','Откройте страницу в Google Chrome.'],
  ['Откройте меню браузера','Нажмите «⋮» и выберите «'+text('Установить приложение','Install app')+'» или «'+text('Добавить на главный экран','Add to Home screen')+'».'],
  ['Установите приложение','Нажмите «'+text('Установить','Install')+'» или «'+text('Добавить','Add')+'». Ярлык появится на устройстве.'],
 ];
 return <Dialog titleId="install-title" title="Установить приложение" onClose={onClose} className="install-dialog">
  <div className="install-language"><div className="field-label" id="install-language-label">Язык устройства</div><ButtonGroup label="Язык устройства" variant="radio" showLabels value={language} onChange={setLanguage} items={[{id:'en',label:'английский'},{id:'ru',label:'русский'}]}/></div>
  <div className="install-instructions-group" role="group" aria-labelledby="install-instructions-label">
   <div className="field-label" id="install-instructions-label">Инструкции по установке</div>
   <div className="install-instructions-field"><ol className="install-timeline">{steps.map(([title,description],index)=><li key={title}><span className="install-step-number" aria-hidden="true">{index+1}</span><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol></div>
  </div>
  {onInstall&&<div className="dialog-actions"><button onClick={onInstall}>установить</button></div>}
 </Dialog>;
}
