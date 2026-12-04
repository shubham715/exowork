import {useSearchParams} from 'react-router-dom';
import {WhatsAppIcon} from '../../features/auth/components/PhoneVerification.jsx';
import './settings.css';
import AuthenticationSettings from './AuthenticationSettings.jsx';
import HeroSlides from './HeroSlides.jsx';
import CompanyLogos from './CompanyLogos.jsx';
import DataManagement from './DataManagement.jsx';
import WhatsAppManagement from './WhatsAppManagement.jsx';
import React,{useEffect,useMemo,useState}from'react';
import axios from'axios';
import{Database,Users,ShieldCheck,MessageCircle,SlidersHorizontal,Plus,Save}from'lucide-react';
import{PageHead}from'../../components/UI';
import{useToast}from'../../App';
import Communication from './Communication';

const sections={'website':'Website settings','access':'Login & registration','master-data':'Master data','communication':'Communication','whatsapp-templates':'WhatsApp templates','whatsapp-logs':'WhatsApp logs','homepage':'Homepage','data-management':'Data management'};
const types=[['qualification','Qualifications'],['state','States'],['district','Districts'],['experience_level','Experience levels'],['industry','Industries'],['language','Languages']];
const csrf=()=>({'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content});
const slugify=value=>value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

export default function Settings(){
  const [params,setParams]=useSearchParams();
  const activeKey=Object.hasOwn(sections,params.get('tab'))?params.get('tab'):'access';
  const section=sections[activeKey];
  const setSection=label=>{const next=new URLSearchParams(params);next.set('tab',Object.keys(sections).find(key=>sections[key]===label));setParams(next)};
  const toast=useToast(),[type,setType]=useState('qualification'),[records,setRecords]=useState({options:[],states:[],districts:[]}),[form,setForm]=useState({name:'',state_id:'',sort_order:0}),[edit,setEdit]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const refresh=()=>axios.get('/admin-api/master-data').then(({data})=>setRecords(data)).catch(e=>setError(e.response?.data?.message||'Could not load master data. Sign in as an authorized admin.'));
  useEffect(()=>{refresh()},[]);
  const items=useMemo(()=>type==='state'?records.states:type==='district'?records.districts:records.options.filter(x=>x.type===type),[records,type]);
  const activeStates=records.states.filter(x=>x.is_active);
  const save=async()=>{if(!form.name.trim()){setError('Enter a name.');return}if(type==='district'&&!form.state_id){setError('Choose a state.');return}setBusy(true);setError('');try{await axios.post(`/admin-api/master-data/${type}`,{name:form.name.trim(),slug:slugify(form.name),sort_order:Number(form.sort_order)||0,...(type==='district'?{state_id:Number(form.state_id)}:{})},{headers:csrf()});setForm({name:'',state_id:'',sort_order:0});await refresh();toast('Master value saved')}catch(e){setError(e.response?.data?.message||'Could not save this value.')}finally{setBusy(false)}};
  const update=async(id,values)=>{setBusy(true);setError('');try{await axios.patch(`/admin-api/master-data/${type}/${id}`,values,{headers:csrf()});setEdit(null);await refresh();toast('Master value updated')}catch(e){setError(e.response?.data?.message||'Could not update this value.')}finally{setBusy(false)}};
  const tabs=[[ShieldCheck,'Login & registration'],[Database,'Master data'],[MessageCircle,'Communication'],[WhatsAppIcon,'WhatsApp templates'],[WhatsAppIcon,'WhatsApp logs'],[SlidersHorizontal,'Homepage'],[SlidersHorizontal,'Website settings'],[Database,'Data management']];
  return <><PageHead title="Settings" sub="Manage account access, communication, website content and platform data in one place."/><nav className="settings-cards settings-tabs" aria-label="Settings sections">{tabs.map(([Icon,label])=><button key={label} aria-current={section===label?'page':undefined} data-section={Object.keys(sections).find(key=>sections[key]===label)} className={section===label?'active':''} onClick={()=>setSection(label)}><Icon/><b>{label}</b></button>)}</nav>{section==='Login & registration'?<AuthenticationSettings/>:section==='Homepage'?<><CompanyLogos/><HeroSlides/></>:section==='Website settings'?<HiringSettings/>:section==='Data management'?<DataManagement/>:section==='WhatsApp templates'?<WhatsAppManagement sectionOverride="templates"/>:section==='WhatsApp logs'?<WhatsAppManagement sectionOverride="logs"/>:section==='Master data'?<div className="data-card" style={{padding:24}}><div className="settings-head"><div><h3>Shared form master data</h3><p>Deactivate old values to preserve existing candidate references. Slugs stay fixed after creation.</p></div></div><label className="field-label" style={{maxWidth:300}}>Dataset<select value={type} onChange={e=>{setType(e.target.value);setEdit(null);setError('')}}>{types.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><div className="form-grid" style={{margin:'18px 0'}}><label className="field-label">Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="New option name"/></label>{type==='district'&&<label className="field-label">State<select value={form.state_id} onChange={e=>setForm({...form,state_id:e.target.value})}><option value="">Select state</option>{activeStates.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}<label className="field-label">Sort order<input type="number" min="0" value={form.sort_order} onChange={e=>setForm({...form,sort_order:e.target.value})}/></label></div><button className="btn primary" disabled={busy} onClick={save}><Plus/>Add value</button>{error&&<p role="alert" className="reg-submit-error">{error}</p>}<div className="table-wrap" style={{overflowX:'auto',marginTop:24}}><table className="data-table"><thead><tr><th>Name</th><th>Slug</th>{type==='district'&&<th>State</th>}<th>Order</th><th>Status</th><th>Actions</th></tr></thead><tbody>{items.map(x=><tr key={x.id}><td>{edit?.id===x.id?<input value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/>:<b>{x.name}</b>}</td><td><code>{x.slug}</code></td>{type==='district'&&<td>{records.states.find(s=>s.id===x.state_id)?.name||'Unknown'}</td>}<td>{edit?.id===x.id?<input type="number" min="0" value={edit.sort_order} onChange={e=>setEdit({...edit,sort_order:e.target.value})} style={{width:75}}/>:x.sort_order}</td><td>{x.is_active?'Active':'Inactive'}</td><td>{edit?.id===x.id?<button className="btn ghost" disabled={busy} onClick={()=>update(x.id,{name:edit.name,sort_order:Number(edit.sort_order)||0})}><Save/>Save</button>:<button className="btn ghost" onClick={()=>setEdit({id:x.id,name:x.name,sort_order:x.sort_order})}>Edit</button>} <button className="btn ghost" disabled={busy} onClick={()=>update(x.id,{is_active:!Boolean(x.is_active)})}>{x.is_active?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table></div></div>:section==='Communication'?<Communication/>:<div className="data-card" style={{padding:24}}><h3>{section}</h3><p>This settings area is not connected to the master data API yet.</p></div>}</>;
}

function HiringSettings() {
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
    <button className="btn primary" disabled={credits===null||busy}><Save size={16}/>{busy?'Saving...':'Save settings'}</button>
  </form>;
}
