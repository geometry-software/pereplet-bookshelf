import {Pencil,Trash2,ShieldCheck,UserRound,UsersRound,BookOpen,LogOut,RefreshCw,Ellipsis,ChevronDown,ChevronUp,ChevronsUpDown,Check,Plus,Globe,Handshake,MapPin,Send,X,DollarSign,HandHelping,CalendarDays,Apple,Smartphone,Download,Heart,Cpu,Info,SquareMinus,SquarePlus} from 'lucide-react';
const icons={application:Cpu,info:Info,heart:Heart,shelfRemove:SquareMinus,shelfReturn:SquarePlus,apple:Apple,android:Smartphone,install:Download,edit:Pencil,trash:Trash2,admin:ShieldCheck,user:UserRound,users:UsersRound,book:BookOpen,logout:LogOut,refresh:RefreshCw,more:Ellipsis,chevronDown:ChevronDown,chevronUp:ChevronUp,sort:ChevronsUpDown,check:Check,plus:Plus,language:Globe,terms:Handshake,sell:DollarSign,give:HandHelping,date:CalendarDays,location:MapPin,send:Send,close:X};
export default function Icon({name,className='',...props}) {
 const Component=icons[name];
 return Component?<Component className={`app-icon ${className}`.trim()} size={16} strokeWidth={1.8} fill="none" aria-hidden="true" {...props}/>:null;
}
