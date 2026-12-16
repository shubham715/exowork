import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React,{useEffect,useState} from 'react';
import axios from 'axios';
import {useNavigate} from 'react-router-dom';
import {Building2,CalendarDays,BriefcaseBusiness,UserCheck,Clock3,ChevronRight,RefreshCw,PhoneCall,CheckCheck,ArrowUpRight} from 'lucide-react';
import {Panel,Status} from '../../components/UI.jsx';
import './dashboard.css';

export default function Dashboard(){
 const {t} = useTranslation();
 const nav=useNavigate(),[data,setData]=useState(null),[days,setDays]=useState(30),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;const load=()=>axios.get('/admin-api/dashboard',{params:{days}}).then(({data})=>{if(active){setData(data);setError('');}}).catch(e=>{if(active)setError(e.response?.data?.message||'Dashboard could not be loaded.');});setData(null);load();const focus=()=>load();const timer=setInterval(()=>{if(document.visibilityState==='visible')load();},60000);window.addEventListener('focus',focus);window.addEventListener('admin-review-updated',focus);return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',focus);window.removeEventListener('admin-review-updated',focus);};},[days,refresh]);
 const s=data?.summary;
 const summary=s?[
 ['Training centers',s.centers,`${s.pending_centers} awaiting review`,Building2,'purple','/admin/centers'],
 ['Batches ending soon',s.batches,'Next 30 days',CalendarDays,'amber','/admin/batches?ending=soon'],
 ['New job requirements',s.jobs,`Created in last ${days} days`,BriefcaseBusiness,'blue','/admin/jobs'],
 ['Interviews scheduled',s.interviews,'Upcoming scheduled / confirmed',Clock3,'teal','/admin/interviews?queue=upcoming'],
 [`Placed in last ${days} days`,s.joined,'Distinct students with recorded joining',UserCheck,'green',`/admin/joining?status=joined&days=${days}`]
 ]:[];
 const max=Math.max(1,...(data?.pipeline||[]).map(x=>x.value));
 return <><div className="dashboard-intro"><div><span>{t("ADMIN COMMAND CENTER")}</span><h1>{t("Placement operations overview")}</h1><p>{t("Live training, hiring and placement records.")}</p></div><div className="intro-actions"><select aria-label="Dashboard reporting period" value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select><button className="btn ghost" onClick={()=>setRefresh(x=>x+1)}><RefreshCw/>{t("Refresh")}</button><button className="btn ghost" onClick={()=>nav('/admin/crm?status=open')}><PhoneCall/>Open follow-ups</button></div></div>
 {error&&<p role="alert">{error} <button className="btn ghost" onClick={()=>setRefresh(x=>x+1)}>{t("Retry")}</button></p>}{!data&&!error&&<LoadingSkeleton label="Loading dashboard records…"/>}
 {data&&<><p><small>{t("Updated ")}{new Date(data.updated_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</small></p><div className="command-stats">{summary.map(([label,value,meta,Icon,tone,to])=><button key={label} className="command-stat" onClick={()=>nav(to)}><span className={'stat-icon '+tone}><Icon/></span><div><label>{label}</label><strong>{value.toLocaleString()}</strong><small>{meta}</small></div><ChevronRight/></button>)}</div>
 <section className="dashboard-actions" aria-labelledby="dashboard-actions-title">
  <header className="dashboard-actions__heading"><div><span className="dashboard-actions__eyebrow">YOUR WORK QUEUES</span><h2 id="dashboard-actions-title">Pending requests & actions</h2><p>Review approvals and keep placements moving.</p></div><span className="dashboard-actions__live"><span/>Live updates</span></header>
  <div className="dashboard-actions__grid">{[
   ['Employer reviews',s.pending_employers,'/admin/employers?status=pending',BriefcaseBusiness,'blue','Review employers'],
   ['Training center reviews',s.pending_centers,'/admin/centers?status=pending',Building2,'purple','Review centers'],
   ['Unconfirmed interviews',data.actions.interviews,'/admin/interviews?queue=unconfirmed',CalendarDays,'teal','Confirm interviews'],
   ['Overdue follow-ups',data.actions.followups,'/admin/crm?queue=overdue',PhoneCall,'amber','Open follow-ups'],
   ['Pending joining',data.actions.joining,'/admin/joining?queue=pending',UserCheck,'green','Review joining']
  ].map(([label,count,url,Icon,tone,action])=><button type="button" className={'dashboard-action dashboard-action--'+tone+(count>0?' has-pending':'')} key={label} onClick={()=>nav(url)} aria-label={`${label}: ${count}. ${action}`}>
   <span className="dashboard-action__top"><span className="dashboard-action__icon"><Icon size={19}/></span><span className={'dashboard-action__state'+(count>0?' is-pending':'')}>{count>0?'Needs review':<><CheckCheck size={13}/>All clear</>}</span></span>
   <strong className="dashboard-action__count">{count.toLocaleString()}</strong>
   <span className="dashboard-action__label">{label}</span>
   <span className="dashboard-action__link">{count>0?action:'View queue'}<ArrowUpRight size={15}/></span>
  </button>)}</div>
 </section>
 <div className="dashboard-grid primary-grid"><Panel title={t("Upcoming batch completions")} sub={t("Batches ending within the next 30 days")} action={<button className="text-link" onClick={()=>nav('/admin/batches')}>{t("All batches ")}<ChevronRight/></button>}><div className="batch-list">{data.batches.map(b=><button key={b.id} onClick={()=>nav('/admin/batches/'+b.id)}><time>{new Date(b.ends_on+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</time><div className="batch-main"><b>{b.job_role} · {b.code}</b><small>{b.center} · {b.district}</small></div><div className="batch-count"><strong>{b.students}</strong><small>{t("students")}</small></div><div className="batch-ready"><strong>{b.ready}</strong><small>job ready</small></div><Status>{b.status}</Status><ChevronRight/></button>)}{!data.batches.length&&<p>No batches ending in the next 30 days.</p>}</div></Panel><Panel title="Placement pipeline" sub={`Distinct students · activity in last ${days} days; ready pool and pending joining are current totals`}><div className="pipeline-bars">{data.pipeline.map(x=><button key={x.name} onClick={()=>nav(x.url)}><span><b>{x.name}</b><strong>{x.value.toLocaleString()}</strong></span><i><em style={{width:(x.value/max*100)+'%'}}/></i></button>)}</div></Panel></div><p className="wa-muted">Website traffic analytics are not connected. Operational figures above come from saved records.</p></>}
 </>;
}
