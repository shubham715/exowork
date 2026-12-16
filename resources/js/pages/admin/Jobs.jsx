import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React,{useEffect,useState}from'react';
import axios from 'axios';
import {Link} from 'react-router-dom';
import {RefreshCw,Power,Trash2,Coins} from 'lucide-react';
import {PageHead,Status,Modal} from '../../components/UI';
const active=job=>['active','published'].includes(job.status);
const headers=()=>({'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content});
const message=e=>Object.values(e.response?.data?.errors||{}).flat().join(' ')||e.response?.data?.message||'The request failed. Please try again.';
export default function Jobs(){
 const {t} = useTranslation();
 const [jobs,setJobs]=useState([]),[canManage,setCanManage]=useState(false),[search,setSearch]=useState(''),[status,setStatus]=useState('all'),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[action,setAction]=useState(null),[busy,setBusy]=useState(false),[actionError,setActionError]=useState('');
 const load=async()=>{setLoading(true);setError('');try{const {data}=await axios.get('/admin-api/jobs');setJobs(data.jobs);setCanManage(data.can_manage)}catch(e){setError(message(e))}finally{setLoading(false)}};
 useEffect(()=>{load()},[]);
 const filtered=jobs.filter(j=>`${j.title} ${j.company} ${j.district||''}`.toLowerCase().includes(search.toLowerCase())&&(status==='all'||(status==='active'?active(j):status==='inactive'?['paused','inactive'].includes(j.status):j.status===status)));
 const choose=(job,type)=>{setAction({job,type,credits:job.profile_credits});setActionError('');setNotice('')};
 const submit=async()=>{if(busy)return;setBusy(true);setActionError('');try{
  const {job,type}=action;
  const result=type==='credits'?await axios.patch(`/admin-api/jobs/${job.id}/credits`,{profile_credits:action.credits,expected_credits:job.profile_credits},{headers:headers()}):type==='delete'?await axios.delete(`/admin-api/jobs/${job.id}`,{headers:headers(),data:{confirmation:'DELETE'}}):await axios.patch(`/admin-api/jobs/${job.id}/status`,{status:type==='activate'?'active':'paused',expected_status:job.status},{headers:headers()});
  setNotice(result.data.message);setAction(null);await load();
 }catch(e){setActionError(message(e))}finally{setBusy(false)}};
 return <><PageHead title={t("Jobs & requirements")} sub="Manage employer requirements, publishing status and availability."><button className="btn ghost" disabled={loading||busy} onClick={load}><RefreshCw size={16}/>{t("Refresh")}</button>{canManage&&<Link className="btn primary" to="/admin/jobs/new">{t("Create requirement")}</Link>}</PageHead>
 <div className="job-summary"><div><b>{jobs.filter(active).length}</b><span>Active requirements</span></div><div><b>{jobs.reduce((n,j)=>n+Number(j.openings||0),0)}</b><span>Total openings</span></div><input aria-label={t("Search jobs")} placeholder="Search jobs or employers…" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Filter jobs by status" value={status} onChange={e=>setStatus(e.target.value)}>{['all','active','inactive','draft','filled','closed'].map(s=><option key={s} value={s}>{s==='all'?t("All statuses"):s[0].toUpperCase()+s.slice(1)}</option>)}</select></div>
 {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 {loading?<LoadingSkeleton label={t("Loading jobs…")}/>:!error&&<div className="data-card table-scroll"><table className="data-table"><thead><tr><th>{t("Requirement")}</th><th>{t("Employer")}</th><th>{t("Location")}</th><th>{t("Skills")}</th><th>Salary / month</th><th>{t("Openings")}</th><th>Deadline</th><th>{t("Status")}</th><th>Credits left</th>{canManage&&<th>{t("Actions")}</th>}</tr></thead><tbody>{filtered.map(j=><tr key={j.id}><td><b>{j.title}</b><small>#{j.id}</small></td><td>{j.company}</td><td>{[j.district,j.state].filter(Boolean).join(', ')||t("Not specified")}</td><td>{j.skills||t("Not specified")}</td><td>{j.salary_min==null&&j.salary_max==null?t("Not specified"):`₹${Number(j.salary_min||0).toLocaleString('en-IN')}–${Number(j.salary_max||0).toLocaleString('en-IN')}`}</td><td>{j.openings}</td><td>{j.application_deadline||'No deadline'}</td><td><Status tone={active(j)?'active':j.status}>{['paused','inactive'].includes(j.status)?t("Inactive"):j.status}</Status></td><td><b>{j.profile_credits-j.profile_credits_used}</b><small>{j.profile_credits_used} used / {j.profile_credits} allocated</small></td>{canManage&&<td><div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'nowrap',width:'max-content',whiteSpace:'nowrap'}}><Link className="btn ghost" to={`/admin/jobs/${j.id}/edit`}>{t("Edit")}</Link><button className="btn ghost" disabled={busy} aria-label={`${active(j)?'Deactivate':'Activate'} ${j.title}`} onClick={()=>choose(j,active(j)?'deactivate':'activate')}><Power size={15}/>{active(j)?t("Deactivate"):t("Activate")}</button><button className="btn danger" disabled={busy} aria-label={`Delete ${j.title}`} onClick={()=>choose(j,'delete')}><Trash2 size={15}/>{t("Delete")}</button><button className="btn ghost" disabled={busy} aria-label={`Edit credits for ${j.title}`} onClick={()=>choose(j,'credits')}><Coins size={15}/>Credits</button></div></td>}</tr>)}</tbody></table>{!filtered.length&&<p>No job requirements match your filters.</p>}</div>}
 <Modal open={!!action&&action.type!=='credits'} onClose={()=>{if(!busy)setAction(null)}} title={action?`${action.type==='delete'?'Delete':action.type==='activate'?'Activate':'Deactivate'} job?`:''} sub={action?`${action.job.title} · ${action.job.company} · #${action.job.id}`:''}>
 <p>{action?.type==='delete'?'This removes the job from available listings. Existing applications, interviews and placement history will be preserved.':action?.type==='activate'?'The job will become available to eligible candidates. The employer must be verified and all publishing requirements must be complete.':'The job will stop accepting new applications. Existing applications and placement history will be preserved.'}</p>
 {actionError&&<p role="alert">{actionError}</p>}<div className="modal-actions"><button className="btn ghost" disabled={busy} onClick={()=>setAction(null)}>{t("Cancel")}</button><button className={'btn '+(action?.type==='activate'?'primary':'danger')} disabled={busy} onClick={submit}>{busy?t("Saving…"):action?.type==='delete'?'Delete job':action?.type==='activate'?'Activate job':'Deactivate job'}</button></div></Modal>
 <Modal open={action?.type==='credits'} onClose={()=>{if(!busy)setAction(null)}} title="Edit job credits" sub={action?.job.title}>
 {action?.type==='credits'&&<form onSubmit={event=>{event.preventDefault();submit();}}>
 <p>{action.job.profile_credits-action.job.profile_credits_used} credits left. {action.job.profile_credits_used} already used.</p>
 <label className="field-label">Total credit allocation<input type="number" required min={action.job.profile_credits_used} max="1000000" step="1" disabled={busy} value={action.credits} onChange={e=>setAction({...action,credits:e.target.value})}/></label>
 {actionError&&<p role="alert">{actionError}</p>}
 <div className="modal-actions"><button type="button" className="btn ghost" disabled={busy} onClick={()=>setAction(null)}>{t("Cancel")}</button><button className="btn primary" disabled={busy}>{busy?t("Saving..."):'Save credits'}</button></div>
 </form>}
 </Modal></>;

}
