export default function DistrictSelect({items=[],value,onChange,customTitle='',onCustomChange,disabled=false,id='district',includeEvents=false}) {
 const events=includeEvents?items.filter(item=>item.kind==='event'):[];
 const districts=items.filter(item=>item.kind!=='event');
 const options=districts.map(district=><option key={district.id} value={district.id}>{district.legacy_name||district.title}</option>);
 return <><label htmlFor={id}>Район</label><select id={id} className={events.some(item=>item.id===value)?'pickup-event-selected':undefined} value={value||''} disabled={disabled} onChange={event=>onChange(event.target.value)} required>
  <option value="" disabled>Выберите район</option>
  {events.map(event=><option className="pickup-event-option" key={event.id} value={event.id}>✦ {event.title}</option>)}
  {events.length?<optgroup label="Районы">{options}</optgroup>:options}
  <option value="__other">Другой район</option>
 </select>{value==='__other'&&<div className="field"><label htmlFor={id+'-custom'}>Название района</label><input id={id+'-custom'} value={customTitle} onChange={event=>onCustomChange(event.target.value)} maxLength={120} disabled={disabled} required/></div>}</>;
}
