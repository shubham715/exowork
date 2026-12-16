import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React,{useEffect,useState}from'react';
import axios from 'axios';
import {useNavigate,useParams,useLocation} from 'react-router-dom';
import {PageHead,Status,Tabs} from '../../components/UI';
export default function Batches(){
 const {t} = useTranslation();
 const route=useLocation();
 const [rows,setRows]=useState([]),[tab,setTab]=useState('All'),[error,setError]=useState(''),[loading,setLoading]=useState(true),{id}=useParams(),nav=useNavigate();
 useEffect(()=>{setLoading(true);setError('');axios.get('/admin-api/batches',{params:{ending:new URLSearchParams(route.search).get('ending')||undefined}}).then(({data})=>setRows(data.batches)).catch(()=>setError('Batches could not be loaded.')).finally(()=>setLoading(false));},[route.search]);
 const batch=rows.find(b=>String(b.id)===id);
 const visible=rows.filter(b=>tab==='All'||b.status===({Active:'active',Completed:'completed',Planned:'planned'}[tab]));
 return <><PageHead title={batch?batch.job_role+' · '+batch.code:t("Batches & readiness")} sub={batch?`${batch.center} · ${batch.district}`:'Real training cohorts, enrollment counts and completion dates.'}/>{error&&<p role="alert">{error}</p>}{!loading&&id&&!batch&&!error?<p role="alert">This batch does not exist or is no longer available.</p>:batch?<section className="panel"><div className="panel-body"><p>Training center: {batch.center}</p><p>Sector: {batch.sector}</p><p>Trainer: {batch.trainer||t("Not assigned")}</p><p>Start: {batch.starts_on} · End: {batch.ends_on}</p><p>Enrolled: {batch.students} / Capacity: {batch.capacity}</p><Status>{batch.status}</Status><p><button className="btn ghost" onClick={()=>nav('/admin/batches')}>Back to batches</button></p></div></section>:<><Tabs tabs={['All','Active','Completed','Planned']} active={tab} setActive={setTab}/>{loading?<LoadingSkeleton label={t("Loading batches…")}/>:<div className="data-card table-scroll"><table className="data-table"><thead><tr><th>{t("Batch")}</th><th>{t("Training center")}</th><th>{t("Location")}</th><th>{t("Start")}</th><th>Completion</th><th>Enrolled</th><th>{t("Capacity")}</th><th>{t("Status")}</th></tr></thead><tbody>{visible.map(b=><tr key={b.id} onClick={()=>nav('/admin/batches/'+b.id)}><td><button className="btn ghost" onClick={()=>nav('/admin/batches/'+b.id)}>{b.job_role}</button><small>{b.code}</small></td><td>{b.center}</td><td>{b.district}</td><td>{b.starts_on}</td><td>{b.ends_on}</td><td>{b.students}</td><td>{b.capacity}</td><td><Status>{b.status}</Status></td></tr>)}</tbody></table>{!visible.length&&<p>No batches in this view.</p>}</div>}</>}</>;
}
