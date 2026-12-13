import {Pencil,Trash2,ShieldCheck,UserRound,UsersRound,BookOpen,LogOut,RefreshCw,Ellipsis,ChevronDown,ChevronUp,ChevronsUpDown,Check,Plus,Globe,Handshake,MapPin,Send,X,Gem,HandHelping,CalendarDays,Apple,Smartphone,Download,Heart,Activity,Info,SquareMinus,SquarePlus,Settings,Archive,ArrowRight} from 'lucide-react';
const icons={arrowRight:ArrowRight,archive:Archive,settings:Settings,application:Activity,info:Info,heart:Heart,shelfRemove:SquareMinus,shelfReturn:SquarePlus,apple:Apple,android:Smartphone,install:Download,edit:Pencil,trash:Trash2,admin:ShieldCheck,user:UserRound,users:UsersRound,book:BookOpen,logout:LogOut,refresh:RefreshCw,more:Ellipsis,chevronDown:ChevronDown,chevronUp:ChevronUp,sort:ChevronsUpDown,check:Check,plus:Plus,language:Globe,terms:Handshake,sell:Gem,give:HandHelping,date:CalendarDays,location:MapPin,send:Send,close:X};
export default function Icon({name,className='',...props}) {
 const Component=icons[name];
 return Component?<Component className={`app-icon ${className}`.trim()} size={16} strokeWidth={1.8} fill="none" aria-hidden="true" {...props}/>:null;
}
