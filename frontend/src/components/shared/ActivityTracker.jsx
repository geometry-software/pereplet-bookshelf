import EmptyState from '../ui/EmptyState';
import DisclosureField from '../ui/DisclosureField';
import {activityDate} from '../../lib/dates';
export default function ActivityTracker({title,entries,emptyText='Пока нет добавленных элементов',defaultOpen=false,layout='registration',open,onOpenChange,children}){
 return <DisclosureField wrapperClassName={layout==='application'?'application-activity':''} label={title} className={`activity-tracker${layout==='application'?' application-tracker':''}`} defaultOpen={defaultOpen} open={open} onOpenChange={onOpenChange}><div className="member-accordion-content">
  {entries.length?<ol className="activity-timeline">{entries.map((entry,index)=><li key={entry.id??index} className={`timeline-entry tone-${entry.tone||'gray'}`}>{layout==='application'?<><div className="timeline-action">{entry.label}</div><div className="timeline-meta">{entry.detail&&<span className="timeline-book">{entry.detail}</span>}<time dateTime={entry.date}>{activityDate(entry.date)}</time></div></>:<><div className="timeline-description"><span>{entry.label}</span>{entry.actor&&<strong>{entry.actor}</strong>}{entry.detail&&<span className="timeline-detail">{entry.detail}</span>}</div><time dateTime={entry.date}>{activityDate(entry.date)}</time></>}</li>)}</ol>:emptyText&&<EmptyState/>}
  {children}
 </div></DisclosureField>;
}
