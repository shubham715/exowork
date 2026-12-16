import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import { formatJobLocations, matchesHiringLocations, matchesJobSearch, matchesLocationSearch } from '../../features/jobLocations.mjs';
import HiringLocationFilter from '../../components/HiringLocationFilter.jsx';
import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { BriefcaseBusiness, MapPin, Users, Search, SlidersHorizontal, ArrowUpRight, ArrowRight, CheckCircle2, FileText, Clock3, Building2, BadgeCheck, X } from 'lucide-react';
import { WorkspaceAction, WorkspaceHeader } from '../../components/WorkspaceUI.jsx';
import ShareJobButton from '../../components/ShareJobButton.jsx';
import JobApplicationDialog, { money, skills } from './JobApplicationDialog.jsx';
import './live-opportunities.css';

const emptyFilters = {type:'',workplace:'',experience:'',salary:'',status:''};

async function track(id, type) {
    const event = { event_id: crypto.randomUUID(), type };
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const { data } = await axios.get('/auth/csrf-token');
            await axios.post(`/candidate-api/jobs/${id}/events`, event, { headers: { 'X-CSRF-TOKEN': data.csrf_token } });
            return;
        } catch (e) { if (e.response && e.response.status < 500) return; }
    }
}
function Opportunity({ job, onOpen, onSave }) {
    const {t} = useTranslation();
    const card = useRef(null);
    useEffect(() => {
        let recorded = false;
        const observer = new IntersectionObserver(entries => {
            if (!recorded && entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
                recorded = true; track(job.id, 'impression'); observer.disconnect();
            }
        }, { threshold: 0.5 });
        observer.observe(card.current);
        return () => observer.disconnect();
    }, [job.id]);
    return <article ref={card} className="live-opportunity">
        <div className="op-card-top"><span className="live-opportunity-icon"><BriefcaseBusiness size={24}/></span><span className="op-verified"><BadgeCheck size={14}/>{t(" Verified employer")}</span></div>
        <div><span className="op-industry">{job.industry || t("Career opportunity")}</span><h3>{job.title}</h3><p><MapPin size={15}/>{formatJobLocations(job)}</p></div>
        <div className="op-salary"><strong>{money(job)}</strong>{(job.salary_min || job.salary_max) ? <span>/ {['monthly','fixed'].includes(String(job.salary_type || 'Monthly').toLowerCase()) ? t("month") : job.salary_type}</span> : null}</div>
        <div className="op-tags"><span><Clock3 size={13}/>{job.job_type || t("Job type unspecified")}</span>{job.workplace_type && <span><Building2 size={13}/>{t(job.workplace_type)}</span>}<span>{job.experience || t("Experience unspecified")}</span></div>
        <p className="op-excerpt">{job.description}</p>
        <div className="op-skills">{skills(job).slice(0,3).map(s=><span key={s}>{s}</span>)}</div>
        <div className="op-card-bottom"><span><Users size={14}/>{job.openings}{t(" openings")}</span>{job.applied && <span className="op-applied"><CheckCircle2 size={14}/>Applied</span>}</div>
        <button className="btn op-details-button" onClick={() => { track(job.id, 'click'); onOpen(job); }}>{t("View opportunity ")}<ArrowUpRight size={17}/></button>
        <ShareJobButton job={job}/>
        {onSave && <button className="btn ghost" onClick={()=>onSave(job)}>Save interest</button>}
    </article>;
}
export default function LiveJobOpportunities() {
    const {t} = useTranslation();
    const location = useLocation(), navigate = useNavigate();
    const params = new URLSearchParams(location.search);
    const incomingQuery = params.get('q') || '';
    const incomingLocation = params.get('location') || '';
    const [jobs, setJobs] = useState(null), [profileResume,setProfileResume] = useState(null), [error, setError] = useState(''), [query, setQuery] = useState(incomingQuery), [selected, setSelected] = useState(null), [version, setVersion] = useState(0);
    const [filters,setFilters] = useState(emptyFilters), [sort,setSort] = useState('newest');
    const [locations, setLocations] = useState([]);
    const resultsHeading = useRef(null);
    useEffect(() => {
        let live = true; setError('');
        axios.get('/candidate-api/opportunities').then(({ data }) => { if (live) {setJobs(data.jobs);setProfileResume(data.profile_resume);} }).catch(() => { if (live) setError('Could not load opportunities. Please try again.'); });
        return () => { live = false; };
    }, [version]);
    const openJob = setSelected;
    useEffect(() => setQuery(incomingQuery), [incomingQuery]);
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const id = params.get('job');
        const job = jobs?.find(row => String(row.id) === id);
        if (job && !selected) openJob(job);
        if (id && jobs && !job) setError('This opportunity is no longer open for applications. Your application and interview records remain available in My interests and Interviews.');
    }, [jobs, location.search]);
    const options = key => [...new Set((jobs || []).map(job => job[key]).filter(Boolean))].sort();
    const activeFilters = Object.entries(filters).filter(([,value])=>value);
    const rows = jobs?.filter(j => matchesJobSearch(j, query, j.title, j.skills, j.industry)
        && matchesHiringLocations(j, locations) && matchesLocationSearch(j, incomingLocation)
        && (!filters.type || j.job_type===filters.type)
        && (!filters.workplace || j.workplace_type===filters.workplace)
        && (!filters.experience || j.experience===filters.experience)
        && (!filters.salary || (['monthly','fixed'].includes(String(j.salary_type || 'Monthly').toLowerCase()) && Number(j.salary_max || j.salary_min)>=Number(filters.salary)))
        && (!filters.status || (filters.status==='applied' ? j.applied : !j.applied)))
        .sort((a,b)=>sort==='salary'?Number(b.salary_max || b.salary_min)-Number(a.salary_max || a.salary_min):sort==='deadline'?(a.application_deadline || '9999').localeCompare(b.application_deadline || '9999'):b.id-a.id);
    const clearSearchParams = (...keys) => {
        const params = new URLSearchParams(location.search);
        if (!keys.some(key => params.has(key))) return;
        keys.forEach(key => params.delete(key));
        navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash }, { replace: true });
    };
    const clearSearch = () => {
        setQuery('');
        clearSearchParams('q');
    };
    const reset = () => {
        setQuery('');
        setLocations([]);
        setFilters(emptyFilters);
        clearSearchParams('q', 'location');
    };
    const exploreAll = () => {
        reset();
        if (jobs.length === 0) {
            setJobs(null);
            setVersion(v=>v+1);
        }
        resultsHeading.current?.focus();
    };
    const save = location.pathname.startsWith('/candidate2/') ? job => {
        try {
            const items = JSON.parse(localStorage.getItem('candidate2-interests') || '[]');
            const id = `job-${job.id}`;
            if (!items.some(item=>item.id===id)) {
                items.push({id, job_post_id:job.id, title:job.title, location:formatJobLocations(job), salary:money(job), type:job.job_type, openings:`${job.openings} openings`, match:null, stage:'Saved', availability:'Not selected', date:new Date().toLocaleDateString('en-IN'), employer:'Shared after confirmation', note:'This opportunity is saved for you to review.'});
                localStorage.setItem('candidate2-interests',JSON.stringify(items));
            }
            navigate('/candidate2/interests');
        } catch { setError('Could not save your interest. Check browser storage and try again.'); }
    } : null;
    return <div className="live-opportunities">
        <WorkspaceHeader title={t("Job opportunities")} description="Browse open roles from verified employers."/>
        <div className="op-quick-filters">
            <div className="op-search-field"><label htmlFor="op-search-query">Search opportunities</label><div className="op-search"><Search size={21} aria-hidden="true"/><input id="op-search-query" placeholder="Job title, skill, industry or location" value={query} onChange={e=>setQuery(e.target.value)}/>{query && <button aria-label={t("Clear search")} onClick={clearSearch}><X size={18}/></button>}</div></div>
            <HiringLocationFilter jobs={jobs} value={locations} onChange={setLocations}/>
        </div>
        <div className="op-workspace"><aside className="op-filters"><div className="op-filter-title"><h3><SlidersHorizontal size={18}/>{t("Refine your search")}</h3><button onClick={reset}>{t("Reset")}</button></div>
            {[['type','Job type','job_type','All job types'],['workplace','Workplace','workplace_type','All workplaces'],['experience','Experience','experience','All experience levels']].map(([key,label,field,placeholder])=><label key={key}>{label}<select value={filters[key]} onChange={e=>setFilters(f=>({...f,[key]:e.target.value}))}><option value="">{placeholder}</option>{options(field).map(v=><option key={v}>{v}</option>)}</select></label>)}
            <label>{t("Monthly salary")}<select value={filters.salary} onChange={e=>setFilters(f=>({...f,salary:e.target.value}))}><option value="">Any salary</option><option value="15000">₹15,000 and above</option><option value="20000">₹20,000 and above</option><option value="30000">₹30,000 and above</option><option value="50000">₹50,000 and above</option></select></label>
            <label>Application status<select value={filters.status} onChange={e=>setFilters(f=>({...f,status:e.target.value}))}><option value="">All opportunities</option><option value="available">Not applied yet</option><option value="applied">{t("Already applied")}</option></select></label>
            <div className="op-filter-note"><FileText size={22}/><strong>Ready for your next role?</strong><p>You can use your profile resume or upload a fresh copy when you apply.</p></div>
        </aside><section className="op-results" aria-label={t("Job opportunities")}>
            <div className="op-results-head">
                <h2 ref={resultsHeading} tabIndex={-1} aria-live="polite">{rows ? `${rows.length} ${rows.length === 1 ? 'opportunity' : 'opportunities'}` : 'Opportunities'}</h2>
                {rows?.length > 0 && <label>{t("Sort by ")}<select aria-label="Sort opportunities" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="salary">Highest salary</option><option value="deadline">Closing soon</option></select></label>}
            </div>
            {(incomingLocation || activeFilters.length > 0) && <div className="op-active-filters">
                {incomingLocation && <button onClick={()=>clearSearchParams('location')} aria-label={`Remove location filter ${incomingLocation}`}>{incomingLocation}<X size={13}/></button>}
                {activeFilters.map(([key,value])=><button key={key} onClick={()=>setFilters(f=>({...f,[key]:''}))}>{key==='salary'?`Salary ≥ ₹${Number(value).toLocaleString('en-IN')}`:value}<X size={13}/></button>)}</div>}
            {error && <div role="alert" className="op-empty"><p>{error}</p><button className="btn primary" onClick={()=>setVersion(v=>v+1)}>{t("Try again")}</button></div>}
            {!jobs && !error && <LoadingSkeleton label="Loading job opportunities"/>}
            {rows?.length > 0 && <div className="live-opportunity-grid">{rows.map(job=><Opportunity key={job.id} job={job} onOpen={openJob} onSave={save}/>)}</div>}
            {!error && rows?.length === 0 && <div className="op-empty op-results-empty">
                <span className="op-empty-icon"><BriefcaseBusiness size={24} aria-hidden="true"/></span>
                <h3>{jobs.length ? 'No matching opportunities' : 'No open opportunities right now'}</h3>
                <p>{jobs.length ? 'Try another search or browse every open role.' : 'Check for newly posted roles.'}</p>
                <WorkspaceAction endIcon={ArrowRight} onClick={exploreAll}>Explore all opportunities</WorkspaceAction>
            </div>}
        </section></div>
        {selected && <JobApplicationDialog key={selected.id} job={selected} profileResume={profileResume}
            onClose={()=>setSelected(null)} onApplied={id=>setJobs(list=>list.map(job=>job.id===id?{...job,applied:true}:job))}/>}
    </div>;
}
