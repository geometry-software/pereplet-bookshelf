export default function NoticePanel({children,actions,className='',actionsClassName='',...props}){
 return <div {...props} className={`notice-panel ${className}`.trim()}>{children}{actions&&<div className={`notice-panel-actions ${actionsClassName}`.trim()}>{actions}</div>}</div>;
}
