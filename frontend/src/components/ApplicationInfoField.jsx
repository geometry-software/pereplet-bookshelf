import {version} from '../../../package.json';
import {requestAppUpdate} from '../lib/appUpdate';
export default function ApplicationInfoField({disabled=false}){
 return <div className="application-info-group" role="group" aria-labelledby="application-info-label"><div className="field-label" id="application-info-label">Версия</div><div className="application-info-field"><div><p className="application-name">pereplet bookshelf</p><p className="application-version">версия {version}</p></div><button type="button" className="app-update-button" disabled={disabled} onClick={requestAppUpdate}>обновить</button></div></div>;
}
