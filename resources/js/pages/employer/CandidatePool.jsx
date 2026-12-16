import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Bookmark, BriefcaseBusiness, GraduationCap, MapPin, CalendarCheck, UsersRound, ArrowLeft, ArrowRight, Download, Search, SlidersHorizontal, RotateCcw, ChevronLeft, ChevronRight, LockKeyhole, CircleCheck, CircleX, CalendarDays, CircleHelp } from 'lucide-react';
import { WorkspaceAction, WorkspaceHeader, WorkspaceStats, WorkspaceBreadcrumb } from '../../components/WorkspaceUI.jsx';
import './posted-jobs.css';
import './candidate-browse.css';
import './candidate-pool.css';
import { CreateShortlistEvent, ShortlistReports, PoolHelp } from './ShortlistEvents.jsx';
import { filterPool, poolCsv, poolStatuses } from './candidate-pool-utils.mjs';

export default function CandidatePool({ data }) {
    const {t} = useTranslation();
    const location = useLocation();
    const { jobId } = useParams();
    const legacyJob = new URLSearchParams(location.search).get('job');
    const job = data.jobs.find(j => String(j.id) === jobId);
    if (!jobId && legacyJob) return <Navigate replace to={`/employer/talent/${encodeURIComponent(legacyJob)}`}/>;
    if (jobId && !job) return <div className="employer-empty"><h2>{t("Job not found")}</h2><p>Select an available job to view its candidates.</p><Link className="btn ghost" to="/employer/talent">{t("Select a job")}</Link></div>;
    return job ? <JobCandidatePool key={job.id} data={data} selectedJob={job}/> : <PoolJobSelection data={data}/>;
}

const statusIcons = { shortlisted: Bookmark, rejected: CircleX, interview_scheduled: CalendarDays, interviewed: CalendarCheck, joined: CircleCheck };

function PoolJobSelection({ data }) {
    const {t} = useTranslation();
    const [query, setQuery] = useState(''), [page, setPage] = useState(1);
    const jobs = data.jobs.filter(j => `${j.title} ${j.id} ${j.district || ''} ${j.state || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
    const pool = data.candidate_pool ?? [];
    const pages = Math.max(1, Math.ceil(jobs.length / 20)), current = Math.min(page, pages);
    return <div className="posted-jobs pool-job-selection">
        <WorkspaceHeader title={t("Candidate pool")} description="Select a job to review its shortlist, create events and track hiring outcomes.">
            <WorkspaceAction to="/employer/jobs" icon={BriefcaseBusiness} variant="secondary">Manage jobs</WorkspaceAction>
        </WorkspaceHeader>
        <WorkspaceStats items={[
            {icon:BriefcaseBusiness,label:'Job requirements',value:data.jobs.length},
            {icon:UsersRound,label:'Candidates in your pool',value:new Set(pool.map(c=>c.candidate_id)).size},
            {icon:CircleCheck,label:'Joined',value:new Set(pool.filter(c=>c.status==='joined').map(c=>c.candidate_id)).size,tone:'green'},
        ]}/>
        <section className="posted-management" aria-label="Find a job requirement"><div className="posted-toolbar"><label className="posted-search"><Search size={17}/><input aria-label="Search job requirements" placeholder="Search by job title, ID or location" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></label>{query&&<WorkspaceAction icon={RotateCcw} variant="secondary" onClick={()=>{setQuery('');setPage(1)}}>{t("Clear search")}</WorkspaceAction>}</div></section>
        <div className="posted-result-count"><span>{jobs.length} {jobs.length===1?'job requirement':'job requirements'} · Choose a role to review candidates</span><span>{t("20 per page")}</span></div>
        {!jobs.length&&<div className="posted-empty"><BriefcaseBusiness size={30}/><h3>{data.jobs.length?'No jobs match your search':'No job requirements yet'}</h3><p>{data.jobs.length?'Try a different job title, ID or location.':'Create a job requirement to start building your candidate pool.'}</p><WorkspaceAction to="/employer/jobs" icon={BriefcaseBusiness}>View job requirements</WorkspaceAction></div>}
        <div className="posted-card-list">{jobs.slice((current-1)*20,current*20).map(job=>{
            const candidates=pool.filter(c=>String(c.job_post_id)===String(job.id));
            return <article className="posted-job-card pool-requirement-card" key={job.id}>
                <header><span className="posted-job-icon"><BriefcaseBusiness size={22}/></span><div className="posted-job-identity"><div><Link to={`/employer/talent/${job.id}`}>{job.title}</Link></div><p><MapPin size={13}/>{[job.district,job.state].filter(Boolean).join(', ') || t("Location not provided")}<span>·</span>{t("Job #")}{job.id}</p></div><span className="workspace-count"><UsersRound size={14}/>{candidates.length}{t(" candidates")}</span></header>
                <div className="workspace-stage-grid">{Object.entries(poolStatuses).map(([status,label])=><div className={`workspace-stage stage-${status}`} key={status}>{React.createElement(statusIcons[status],{size:16})}<div><strong>{candidates.filter(c=>c.status===status).length}</strong><span>{label}</span></div></div>)}</div>
                <footer><div className="posted-job-dates"><span>{candidates.length?'Review candidate activity and manage your shortlist.':'No candidates added to this pool yet.'}</span></div><div className="posted-job-cta"><WorkspaceAction to={`/employer/talent/${job.id}`} icon={UsersRound} endIcon={ArrowRight}>{t("View candidates")}</WorkspaceAction></div></footer>
            </article>;
        })}</div>
        {pages>1&&<div className="employer-pagination"><span>{t("Page ")}{current}{t(" of ")}{pages}</span><WorkspaceAction variant="secondary" icon={ChevronLeft} disabled={current===1} onClick={()=>setPage(current-1)}>{t("Previous")}</WorkspaceAction><WorkspaceAction variant="secondary" endIcon={ChevronRight} disabled={current===pages} onClick={()=>setPage(current+1)}>{t("Next")}</WorkspaceAction></div>}
    </div>;
}

function JobCandidatePool({ data, selectedJob }) {
    const {t} = useTranslation();
    const navigate = useNavigate();
    const route=useLocation();
    const initialStatus=new URLSearchParams(route.search).get('status');
    const [restoring, setRestoring] = useState(null), [error, setError] = useState('');
    const [query, setQuery] = useState(''), [page, setPage] = useState(1), [status, setStatus] = useState(initialStatus==='all'?'':Object.hasOwn(poolStatuses,initialStatus)?initialStatus:'shortlisted'), [month, setMonth] = useState('');
    const [selected, setSelected] = useState([]), [eventOpen, setEventOpen] = useState(false), [reportsOpen, setReportsOpen] = useState(false), [notice, setNotice] = useState(''), [helpOpen,setHelpOpen]=useState(false);
    const job = String(selectedJob.id);
    const records = (data.candidate_pool ?? []).filter(c => String(c.job_post_id) === job);
    const rows = filterPool(records, {job, query, status, month});
    const selectedRows = rows.filter(c => selected.includes(c.candidate_id));
    const shortlisted = status === 'shortlisted';
    const pages = Math.max(1, Math.ceil(rows.length / 20)), current = Math.min(page, pages);
    useEffect(() => { setSelected([]); setPage(1); }, [query, status, month]);
    const selectStatus = value => { setStatus(value); setSelected([]); setPage(1); };
    async function reviewAgain(candidate) {
        if (restoring !== null) return;
        setRestoring(candidate.candidate_id); setError('');
        try { await axios.post(`/employer-api/jobs/${candidate.job_post_id}/candidates/${candidate.candidate_id}/restore`, {}, {headers:{'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content}}); navigate(`/employer/jobs/${candidate.job_post_id}/candidates`); }
        catch(e) { setError(e.response?.data?.message || 'Could not restore this candidate. Please try again.'); }
        finally { setRestoring(null); }
    }
    const exportCsv = () => {
        const url = URL.createObjectURL(new Blob([poolCsv(rows)], {type:'text/csv;charset=utf-8'}));
        const link = document.createElement('a'); link.href=url; link.download=`exowork-job-${job}-candidates.csv`;
        document.body.appendChild(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    return <div className="tp-workspace">
        <WorkspaceBreadcrumb items={[{label:"Select another job",to:"/employer/talent",icon:ArrowLeft},{label:`Job #${job}`}]} />
        <WorkspaceHeader title={selectedJob.title} description={<><MapPin size={15}/>{[selectedJob.district,selectedJob.state].filter(Boolean).join(', ') || t("Location not provided")} · Job #{job} · {records.length} candidate records</>}>
            <WorkspaceAction to={`/employer/interviews?job=${job}`} variant="secondary" icon={CalendarDays}>{t("Interviews")}</WorkspaceAction>
            <WorkspaceAction variant="secondary" icon={CircleHelp} onClick={()=>setHelpOpen(true)}>{t("How it works")}</WorkspaceAction>
            <WorkspaceAction variant="secondary" icon={Download} disabled={!rows.length} onClick={exportCsv}>Export CSV ({rows.length})</WorkspaceAction>
            <WorkspaceAction to={`/employer/jobs/${job}/candidates`} icon={UsersRound} endIcon={ArrowRight}>{t("Browse candidates")}</WorkspaceAction>
        </WorkspaceHeader>
        <section className="tp-panel" aria-label={t("Candidate filters")}><div className="tp-status-tabs" aria-label="Filter by hiring status">{[['','All candidates',UsersRound],...Object.entries(poolStatuses).map(([value,label])=>[value,label,statusIcons[value]])].map(([value,label,Icon])=><button key={value} className={`tp-status-${value || 'all'}`} aria-pressed={status===value} onClick={()=>selectStatus(value)}><Icon size={17}/><span>{label}</span><b>{value?records.filter(c=>c.status===value).length:records.length}</b></button>)}</div>
        <div className="tp-filters"><label className="tp-search"><span>{t("Search candidates")}</span><div><Search size={17}/><input placeholder="Name, skill or job" value={query} onChange={e=>setQuery(e.target.value)}/></div></label><label><span>{t("Status")}</span><select value={status} onChange={e=>selectStatus(e.target.value)}><option value="">{t("All statuses")}</option>{Object.entries(poolStatuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label><span>Status month</span><input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label><button className="tp-reset" disabled={!query&&!status&&!month} onClick={()=>{setQuery('');selectStatus('');setMonth('')}}><RotateCcw size={15}/>{t("Reset")}</button></div><p className="tp-filter-note">Month uses the candidate’s latest hiring status date, in IST.</p></section>
        {error&&<div className="tp-alert" role="alert">{error}</div>}{notice&&<div className="tp-success" role="status"><CircleCheck size={17}/>{notice}<button onClick={()=>setReportsOpen(true)}>View report<ArrowRight size={14}/></button></div>}
        <div className="tp-results-heading"><div><h2>{status?poolStatuses[status]:t("All candidates")}<span>{rows.length}</span></h2><p>{shortlisted?'Select candidates to schedule interviews and request their attendance response.':'Review candidate details and their latest hiring outcome.'}</p></div>{shortlisted&&<button className="btn ghost" onClick={()=>setReportsOpen(true)}><CalendarCheck size={16}/>{t("Notification reports")}</button>}</div>
        {shortlisted&&<div className="tp-selection-bar"><label><input type="checkbox" checked={rows.length>0&&selectedRows.length===rows.length} ref={el=>{if(el)el.indeterminate=selectedRows.length>0&&selectedRows.length<rows.length}} disabled={!rows.length || rows.length>500} onChange={e=>setSelected(e.target.checked?rows.map(c=>c.candidate_id):[])}/><span>Select all {rows.length} filtered candidates</span></label><span>{selectedRows.length}{t(" selected")}</span><button className="btn primary" disabled={!selectedRows.length} onClick={()=>setEventOpen(true)}><CalendarDays size={16}/>{t("Schedule interview")}<ArrowRight size={15}/></button>{rows.length>500&&<small>Narrow your filters to select up to 500 candidates per event.</small>}</div>}
        {!rows.length&&<div className="tp-empty"><UsersRound size={32}/><h3>{records.length?'No candidates match your filters':'No candidates in this pool yet'}</h3><p>{records.length?'Try another search, status or month.':'Browse candidates for this job and add them to your shortlist.'}</p><Link className="btn primary" to={`/employer/jobs/${job}/candidates`}>{t("Browse candidates")}<ArrowRight size={16}/></Link></div>}
        <div className="tp-candidate-list">{rows.slice((current-1)*20,current*20).map(c=>{
            const name=[c.first_name,c.last_name].filter(Boolean).join(' '), Icon=statusIcons[c.status] || Bookmark;
            const facts=[['Education',c.qualification,GraduationCap],['Training course',c.training_course,GraduationCap],['Experience',c.experience_type,BriefcaseBusiness],['Availability',c.availability,CalendarCheck]].filter(([,v])=>v);
            const skills=[...new Set((c.skills || '').split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean))];
            return <article className={`tp-candidate tp-card-${c.status} ${selected.includes(c.candidate_id)?'tp-is-selected':''}`} key={c.candidate_id}><header>{shortlisted&&<input className="tp-candidate-checkbox" type="checkbox" aria-label={`Select ${name}`} checked={selected.includes(c.candidate_id)} disabled={!selected.includes(c.candidate_id)&&selected.length>=500} onChange={e=>setSelected(e.target.checked?[...selected,c.candidate_id]:selected.filter(id=>id!==c.candidate_id))}/>}<span className="tp-avatar">{[c.first_name,c.last_name].filter(Boolean).map(n=>n[0]).join('')}</span><div className="tp-person"><h3>{name}</h3><p><MapPin size={13}/>{[c.district,c.state].filter(Boolean).join(', ') || t("Location not provided")}{c.candidate_code&&<><span>·</span>{c.candidate_code}</>}</p></div><div className="tp-outcome"><span className={`tp-badge tp-status-${c.status}`}><Icon size={14}/>{poolStatuses[c.status] || c.status}</span>{c.status_date&&<time dateTime={c.status_date}>{new Date(c.status_date.slice(0,10)+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</time>}</div></header>
            <div className="tp-card-content"><dl className="tp-facts">{facts.map(([label,value,FactIcon])=><div key={label}><FactIcon size={17}/><div><dt>{label}</dt><dd>{value}</dd></div></div>)}</dl>{!!skills.length&&<div className="tp-skills"><span>{t("Skills")}</span><div>{skills.map(skill=><span key={skill}>{skill}</span>)}</div></div>}</div>
            <footer><span className="tp-access"><LockKeyhole size={14}/>{c.unlocked_at?'Profile unlocked':'Profile locked'}</span>{c.status==='rejected'&&c.can_review_again?<button className="btn primary" disabled={restoring!==null} onClick={()=>reviewAgain(c)}><RotateCcw size={15}/>{restoring===c.candidate_id?'Restoring…':'Review again'}</button>:<Link className="btn ghost" to={`/employer/jobs/${job}/candidates`}>View job candidates<ArrowRight size={15}/></Link>}</footer></article>;
        })}</div>
        {pages>1&&<div className="tp-pagination"><span>{t("Page ")}{current}{t(" of ")}{pages}</span><button className="btn ghost" disabled={current===1} onClick={()=>setPage(current-1)}><ChevronLeft size={16}/>{t("Previous")}</button><button className="btn ghost" disabled={current===pages} onClick={()=>setPage(current+1)}>{t("Next")}<ChevronRight size={16}/></button></div>}
        {eventOpen&&<CreateShortlistEvent job={selectedJob} candidates={selectedRows} onClose={()=>setEventOpen(false)} onCreated={result=>{setEventOpen(false);setSelected([]);setNotice(result.message);window.dispatchEvent(new Event('employer-profile-updated'))}}/>}
        {helpOpen&&<PoolHelp onClose={()=>setHelpOpen(false)}/>}
        {reportsOpen&&<ShortlistReports job={selectedJob} onClose={()=>setReportsOpen(false)}/>}
    </div>;
}
