import Icon from '../../components/ui/Icons';
export default function VersionTrack({from,to,label}){
 return <div className="app-version-track" aria-label={label}>
  <span className="app-version-current">{from}</span>
  {to&&<><Icon name="arrowRight"/><strong className="app-version-target">{to}</strong></>}
 </div>;
}
