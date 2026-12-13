import {version} from '../../../package.json';
import {requestAppUpdate} from '../lib/appUpdate';
import DisclosureField from './DisclosureField';
export default function ApplicationInfoField({disabled=false,open,onOpenChange}){
 return <DisclosureField label="Версия" wrapperClassName="application-info-group" className="application-version-tracker" defaultOpen open={open} onOpenChange={onOpenChange}>
  <div className="member-accordion-content"><div className="application-info-field"><div><p className="application-name">pereplet bookshelf</p><p className="application-version">версия {version}</p></div><button type="button" className="app-update-button" disabled={disabled} onClick={requestAppUpdate}>обновить</button></div></div>
 </DisclosureField>;
}
