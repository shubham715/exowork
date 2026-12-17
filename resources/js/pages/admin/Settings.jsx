import ProfilePassword from '../../components/ProfilePassword.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import MasterDataSettings from './MasterDataSettings.jsx';
import {useSearchParams} from 'react-router-dom';
import {WhatsAppIcon} from '../../features/auth/components/PhoneVerification.jsx';
import './settings.css';
import AuthenticationSettings from './AuthenticationSettings.jsx';
import HeroSlides from './HeroSlides.jsx';
import CompanyLogos from './CompanyLogos.jsx';
import DataManagement from './DataManagement.jsx';
import WhatsAppManagement from './WhatsAppManagement.jsx';
import React,{useEffect,useState}from'react';
import axios from'axios';
import{Database,ShieldCheck,MessageCircle,SlidersHorizontal,Save}from'lucide-react';
import{PageHead}from'../../components/UI';
import Communication from './Communication';

const csrf=()=>({'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content});
const sections={'website':'Website settings','access':'Login & registration','master-data':'Master data','communication':'Communication','whatsapp-templates':'WhatsApp templates','whatsapp-logs':'WhatsApp logs','homepage':'Homepage','data-management':'Data management'};
export default function Settings(){
  const {t} = useTranslation();
  const [params,setParams]=useSearchParams();
  const activeKey=Object.hasOwn(sections,params.get('tab'))?params.get('tab'):'access';
  const section=sections[activeKey];
  const setSection=label=>{const next=new URLSearchParams(params);next.set('tab',Object.keys(sections).find(key=>sections[key]===label));setParams(next)};
  const tabs=[[ShieldCheck,'Login & registration'],[Database,'Master data'],[MessageCircle,'Communication'],[WhatsAppIcon,'WhatsApp templates'],[WhatsAppIcon,'WhatsApp logs'],[SlidersHorizontal,'Homepage'],[SlidersHorizontal,'Website settings'],[Database,'Data management']];
  return <><PageHead title={t("Settings")} sub="Manage account access, communication, website content and platform data in one place."/><ProfilePassword/><nav className="settings-cards settings-tabs" aria-label="Settings sections">{tabs.map(([Icon,label])=><button key={label} aria-current={section===label?'page':undefined} data-section={Object.keys(sections).find(key=>sections[key]===label)} className={section===label?'active':''} onClick={()=>setSection(label)}><Icon/><b>{label}</b></button>)}</nav>{section==='Login & registration'?<AuthenticationSettings/>:section==='Homepage'?<><CompanyLogos/><HeroSlides/></>:section==='Website settings'?<HiringSettings/>:section==='Data management'?<DataManagement/>:section==='WhatsApp templates'?<WhatsAppManagement sectionOverride="templates"/>:section==='WhatsApp logs'?<WhatsAppManagement sectionOverride="logs"/>:section==='Master data'?<MasterDataSettings/>:section==='Communication'?<Communication/>:<div className="data-card" style={{padding:24}}><h3>{section}</h3><p>This settings area is not connected to the master data API yet.</p></div>}</>;
}

function HiringSettings() {
  const {t} = useTranslation();
  const [credits,setCredits]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    axios.get('/admin-api/hiring-settings',{signal:controller.signal})
      .then(({data})=>setCredits(data.default_profile_credits))
      .catch(e=>{if(!controller.signal.aborted)setError(e.response?.data?.message||'Could not load website settings.');});
    return ()=>controller.abort();
  },[]);
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const {data}=await axios.put('/admin-api/hiring-settings',{default_profile_credits:credits},{headers:csrf()});
      setCredits(data.default_profile_credits);
      setNotice('Default job credits saved.');
    } catch(e) {
      setError(Object.values(e.response?.data?.errors||{}).flat().join(' ')||e.response?.data?.message||'Could not save website settings.');
    } finally {setBusy(false);}
  }
  return <form className="data-card" style={{padding:24}} onSubmit={save}>
    <h3>Candidate profile credits</h3>
    <p>The starting allocation applies when a job is created.</p>
    <label className="field-label" style={{maxWidth:300}}>Default credits per job
      <input type="number" min="0" max="1000000" step="1" required disabled={credits===null||busy} value={credits??''} onChange={e=>setCredits(e.target.value)}/>
    </label>
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <button className="btn primary" disabled={credits===null||busy}><Save size={16}/>{busy?t("Saving..."):'Save settings'}</button>
  </form>;
}
