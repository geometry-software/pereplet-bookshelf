export default function DistrictSelect({items=[],value,onChange,customTitle='',onCustomChange,disabled=false,id='district'}) {
 return <><label htmlFor={id}>Район</label><select id={id} value={value||''} disabled={disabled} onChange={event=>onChange(event.target.value)} required>
  <option value="" disabled>Выберите район</option>
  {items.map(district=><option key={district.id} value={district.id}>{district.title}</option>)}
  <option value="__other">Другой район</option>
 </select>{value==='__other'&&<div className="field"><label htmlFor={id+'-custom'}>Название района</label><input id={id+'-custom'} value={customTitle} onChange={event=>onCustomChange(event.target.value)} maxLength={120} disabled={disabled} required/></div>}</>;
}
