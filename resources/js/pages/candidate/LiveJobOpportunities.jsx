import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import { formatJobLocations, matchesHiringLocations, matchesJobSearch, matchesLocationSearch } from '../../features/jobLocations.mjs';
import HiringLocationFilter from '../../components/HiringLocationFilter.jsx';
import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { BriefcaseBusiness, MapPin, Users, Search, SlidersHorizontal, ArrowUpRight, ArrowRight, CheckCircle2, FileText, Clock3, Building2, ChevronDown, BadgeCheck, X } from 'lucide-react';
import { WorkspaceAction, WorkspaceHeader } from '../../components/WorkspaceUI.jsx';
import ShareJobButton from '../../components/ShareJobButton.jsx';
import JobApplicationDialog, { JobPay, money, skills } from './JobApplicationDialog.jsx';
import './live-opportunities.css';
import './candidate-job-list.css';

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
function EmployerLogo({ initial, url }) {
    const [failedUrl, setFailedUrl] = useState(null);
    return <span className="listing-logo" aria-hidden="true">
        {url && url !== failedUrl
            ? <img src={url} alt="" loading="lazy" onError={()=>setFailedUrl(url)}/>
            : initial || <Building2 size={21}/>}
    </span>;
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
    const jobSkills = [...new Set(skills(job))].slice(0, 5);
    const facts = [
        [MapPin, formatJobLocations(job)],
        [BriefcaseBusiness, t(job.experience)],
        [Clock3, t(job.job_type)],
        [Building2, t(job.workplace_type)],
    ];
    return <article ref={card} className="candidate-job">
        <div className="listing-heading">
            <div className="listing-identity">
                <EmployerLogo initial={job.employer_initial} url={job.employer_logo_url}/>
                <div>
                    <h3>{job.title}</h3>
                    <div className="listing-source">
                        {job.industry && <span>{job.industry}</span>}
                        <span className="listing-verified"><BadgeCheck size={16}/>{t('Verified employer')}</span>
                    </div>
                </div>
            </div>
            <JobPay job={job}/>
        </div>
        <div className="listing-facts">
            {facts.map(([Icon, value], index) => value && <span key={index}><Icon size={16}/>{value}</span>)}
        </div>
        {job.description && <div className="listing-summary"><FileText size={16}/><p>{job.description}</p></div>}
        {jobSkills.length > 0 && <ul className="listing-skills">
            {jobSkills.map(skill => <li key={skill}>{skill}</li>)}
        </ul>}
        <div className="listing-footer">
            <div className="listing-status">
                {job.openings != null && <span><Users size={16}/>{Number(job.openings) === 1
                    ? t('1 opening') : t('{count} openings', {count: job.openings})}</span>}
                {job.applied && <span className="listing-applied"><CheckCircle2 size={16}/>{t('Applied')}</span>}
            </div>
            <div className="listing-actions">
                <ShareJobButton job={job}/>
                {onSave && <WorkspaceAction variant="secondary" onClick={()=>onSave(job)}>{t('Save interest')}</WorkspaceAction>}
                <WorkspaceAction endIcon={ArrowUpRight} onClick={() => { track(job.id, 'click'); onOpen(job); }}>
                    {t('View opportunity')}
                </WorkspaceAction>
            </div>
        </div>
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
    const [filtersOpen, setFiltersOpen] = useState(false);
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
    return <div className="live-opportunities opportunity-browser">
        <WorkspaceHeader title={t("Job opportunities")} description={t('Browse open roles from verified employers.')}/>
        <div className="op-quick-filters">
            <div className="op-search-field"><label htmlFor="op-search-query">{t('Search opportunities')}</label><div className="op-search"><Search size={21} aria-hidden="true"/><input id="op-search-query" placeholder={t('Job title, skill, industry or location')} value={query} onChange={e=>setQuery(e.target.value)}/>{query && <button aria-label={t("Clear search")} onClick={clearSearch}><X size={18}/></button>}</div></div>
            <HiringLocationFilter jobs={jobs} value={locations} onChange={setLocations}/>
        </div>
        <div className="op-workspace"><aside className="op-filters"><div className="op-filter-title">
            <h3><SlidersHorizontal size={18}/>{t('Filters')}</h3>
            <button className="filter-toggle" aria-expanded={filtersOpen} aria-controls="job-filters" onClick={()=>setFiltersOpen(!filtersOpen)}>
                <SlidersHorizontal size={17}/>{t('Filters')}<ChevronDown size={16}/>
            </button><button onClick={reset}>{t("Reset")}</button></div>
            <div id="job-filters" className={filtersOpen ? 'is-open' : ''}>
            {[['type','Job type','job_type','All job types'],['workplace','Workplace','workplace_type','All workplaces'],['experience','Experience','experience','All experience levels']].map(([key,label,field,placeholder])=><label key={key}>{t(label)}<select value={filters[key]} onChange={e=>setFilters(f=>({...f,[key]:e.target.value}))}><option value="">{t(placeholder)}</option>{options(field).map(v=><option key={v}>{t(v)}</option>)}</select></label>)}
            <label>{t("Monthly salary")}<select value={filters.salary} onChange={e=>setFilters(f=>({...f,salary:e.target.value}))}><option value="">{t('Any salary')}</option><option value="15000">{t('₹15,000 and above')}</option><option value="20000">{t('₹20,000 and above')}</option><option value="30000">{t('₹30,000 and above')}</option><option value="50000">{t('₹50,000 and above')}</option></select></label>
            <label>{t('Application status')}<select value={filters.status} onChange={e=>setFilters(f=>({...f,status:e.target.value}))}><option value="">{t('All opportunities')}</option><option value="available">{t('Not applied yet')}</option><option value="applied">{t("Already applied")}</option></select></label>
            </div>
        </aside><section className="op-results" aria-label={t("Job opportunities")}>
            <div className="op-results-head">
                <h2 ref={resultsHeading} tabIndex={-1} aria-live="polite">{rows ? (rows.length === 1 ? t('1 opportunity') : t('{count} opportunities', {count: rows.length})) : t('Opportunities')}</h2>
                {rows?.length > 0 && <label>{t("Sort by ")}<select aria-label={t('Sort opportunities')} value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">{t('Newest first')}</option><option value="salary">{t('Highest salary')}</option><option value="deadline">{t('Closing soon')}</option></select></label>}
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
