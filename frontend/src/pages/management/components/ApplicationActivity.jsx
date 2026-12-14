import EmptyState from '../../../components/ui/EmptyState';
import useApplicationActivity from '../../../hooks/useApplicationActivity';
import ActivityTracker from '../../../components/shared/ActivityTracker';
import ActivityInfo from '../../../components/shared/ActivityInfo';
export default function ApplicationActivity({open,onOpenChange,defaultOpen=true}){
 const state=useApplicationActivity();
 return <ActivityTracker layout="application" title={<>Лента активности <ActivityInfo/></>} entries={state.entries} open={open} onOpenChange={onOpenChange} defaultOpen={defaultOpen} emptyText="">
  {state.error&&<p className="form-error" role="alert">{state.error}</p>}
  <div className="activity-pagination">{state.loading?<span className="inline-loading" role="status"><span className="inline-spinner" aria-hidden="true"/>загрузка…</span>:state.error||state.hasMore?<button type="button" className="secondary" onClick={state.load}>{state.error?'повторить':'загрузить ещё'}</button>:state.entries.length?<p className="registration-note">больше нет элементов</p>:<EmptyState/>}</div>
 </ActivityTracker>;
}
