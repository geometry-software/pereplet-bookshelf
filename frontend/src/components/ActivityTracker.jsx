import AnimatedDetails from './AnimatedDetails';
import Icon from './Icons';
import {activityDate} from '../lib/dates';
export default function ActivityTracker({title,entries,emptyText='История пока пуста',defaultOpen=false,layout='registration',children}){
 return <AnimatedDetails className={`member-tracker activity-tracker${layout==='application'?' application-tracker':''}`} defaultOpen={defaultOpen} summary={<>{title}<Icon name="chevronDown"/></>}><div className="member-accordion-content">
  {entries.length?<ol className="activity-timeline">{entries.map((entry,index)=><li key={entry.id??index} className={`timeline-entry tone-${entry.tone||'gray'}`}>{layout==='application'?<><div className="timeline-action">{entry.label}</div><div className="timeline-meta">{entry.detail&&<span className="timeline-book">{entry.detail}</span>}<time dateTime={entry.date}>{activityDate(entry.date)}</time></div></>:<><div className="timeline-description"><span>{entry.label}</span>{entry.actor&&<strong>{entry.actor}</strong>}{entry.detail&&<span className="timeline-detail">{entry.detail}</span>}</div><time dateTime={entry.date}>{activityDate(entry.date)}</time></>}</li>)}</ol>:emptyText&&<p className="registration-note">{emptyText}</p>}
  {children}
 </div></AnimatedDetails>;
}
