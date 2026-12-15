import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {ArrowUpRight, BriefcaseBusiness, Building2, ChevronRight, Clock3, LockKeyhole, MapPin, Search, SlidersHorizontal, Users} from 'lucide-react';
import {Modal, PageHead} from '../../components/UI.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import { formatJobLocations } from '../../features/jobLocations.mjs';
import { money } from '../candidate/JobApplicationDialog.jsx';
import PublicHeader from '../../features/public-site/components/PublicHeader.jsx';
import PublicFooter from '../../features/public-site/components/PublicFooter.jsx';
import './landing-reference.css';
import './homepage-discovery.css';
import '../candidate/live-opportunities.css';
import './public-jobs.css';

const roles = [
  ['Customer Support Executive','Bengaluru','Customer service','Communication, Problem solving'],
  ['Sales Associate','Mumbai','Retail & sales','Sales, Customer relations'],
  ['Data Entry Operator','Delhi','Administration','Typing, MS Excel'],
  ['Warehouse Executive','Hyderabad','Logistics','Inventory, Order processing'],
  ['Front Desk Executive','Pune','Hospitality','Communication, Scheduling'],
  ['Accounts Assistant','Ahmedabad','Finance','Tally, Bookkeeping'],
  ['Delivery Executive','Chennai','Logistics','Navigation, Customer service'],
  ['Machine Operator','Jaipur','Manufacturing','Machine operation, Quality checks'],
  ['HR Assistant','Noida','Human resources','Recruitment, MS Office'],
  ['Digital Marketing Executive','Gurugram','Marketing','Social media, Content writing'],
  ['Retail Store Executive','Kolkata','Retail & sales','Billing, Stock management'],
  ['IT Support Associate','Bengaluru','Information technology','Troubleshooting, Networking'],
  ['Quality Inspector','Chennai','Manufacturing','Inspection, Documentation'],
  ['Office Coordinator','Delhi','Administration','Coordination, MS Office'],
  ['Telecaller','Lucknow','Customer service','Communication, Follow-ups'],
  ['Electrician','Surat','Technical services','Wiring, Maintenance'],
  ['Food & Beverage Associate','Goa','Hospitality','Customer service, Food safety'],
  ['Graphic Designer','Pune','Design','Photoshop, Visual design'],
  ['Operations Executive','Indore','Operations','Coordination, Reporting'],
  ['Recruitment Associate','Hyderabad','Human resources','Sourcing, Interview scheduling'],
];
const jobs = roles.map(([title,city,industry,skills],i)=>({id:i+1,title,city,industry,skills:skills.split(', '),salary:14000+(i%6)*3000,experience:i%3===0?'Fresher welcome':'1–3 years',workplace:i===9||i===17?'Hybrid':'On-site',openings:3+i%8}));
function JobFilters({alertId, login}) {
  return <>      <fieldset disabled aria-describedby={alertId}><legend className="public-jobs-sr">Log in to enable more job filters</legend>{[['Job type','All job types'],['Workplace','All workplaces'],['Experience','All experience levels'],['Monthly salary','Any salary']].map(([label,value])=><label key={label}>{label}<select><option>{value}</option></select></label>)}</fieldset>
      <div className="public-filter-alert" id={alertId} role="note"><LockKeyhole size={20}/><strong>Log in to use more filters</strong><p>Narrow your results by job type, experience, or salary.</p><Link to={login}>Log in <ArrowUpRight size={14}/></Link></div></>;
}

export default function PublicJobs() {
  const navigate=useNavigate();
  const [params, setParams] = useSearchParams();
  const [prompt,setPrompt]=useState(false),[query,setQuery]=useState(''),[place,setPlace]=useState(''),[filtersOpen,setFiltersOpen]=useState(false);
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const search = new URLSearchParams([...params].filter(([key, value]) => value && ['q','location','experience','workplace','job_type','page'].includes(key)));
  const searchKey = search.toString();
  const live = params.has('browse') || !!searchKey;
  const candidateSearch = new URLSearchParams([...search].filter(([key]) => ['q', 'location'].includes(key)));
  const destination = `/candidate/opportunities${candidateSearch.size ? `?${candidateSearch}` : ''}`;
  const login = `/login?role=candidate&next=${encodeURIComponent(destination)}`;
  const promptLogin = typeof prompt === 'number'
    ? `/login?role=candidate&next=${encodeURIComponent(`/jobs/${prompt}?apply=1`)}`
    : login;

  useEffect(()=>{const controller=new AbortController();axios.get('/candidate-api/profile',{signal:controller.signal}).then(({data})=>{if(data.candidate)navigate(destination,{replace:true});}).catch(()=>{});return()=>controller.abort();},[navigate, destination]);
  useEffect(() => {
    setQuery(params.get('q') || '');
    setPlace(params.get('location') || '');
  }, [params]);
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    axios.get(`/public-api/jobs${searchKey ? `?${searchKey}` : ''}`, { signal: controller.signal })
      .then(({ data }) => setResult({ searchKey, retry, page: data }))
      .catch(() => { if (!controller.signal.aborted) setResult({ searchKey, retry, error: true }); });
    return () => controller.abort();
  }, [live, searchKey, retry]);

  const current = result?.searchKey === searchKey && result.retry === retry ? result : null;
  const rows = live ? current?.page?.data ?? [] : jobs;
  const open = job => setPrompt(live ? job.id : true);
  const submit = event => {
    event.preventDefault();
    const next = new URLSearchParams(search);
    next.delete('page');
    next.set('browse', '1');
    const fields = { q: query.trim(), location: place.trim() };
    Object.entries(fields).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key));
    setParams(next);
  };
  const showPage = page => {
    const next = new URLSearchParams(params);
    next.set('page', page);
    setParams(next);
  };
  return <div className="ex-home public-jobs"><PublicHeader candidateLogin={login}/><main className="public-jobs-main live-opportunities">
    <div className="public-jobs-breadcrumb"><Link to="/">Home</Link><ChevronRight size={13}/><span>Find jobs</span></div>
    <div className="op-hero"><PageHead kicker="YOUR NEXT CHAPTER STARTS HERE" title="Work that moves you forward." sub="Explore roles, discover your strengths, and take the next step in your career."/><div className="op-hero-note"><BriefcaseBusiness/><div><strong>A little inspiration. A new beginning.</strong><span>Find your fit with EXOWORK.</span></div></div></div>
    <div className="public-jobs-preview"><span>EXPLORE THE POSSIBILITIES</span><p><Link to={login}>Log in</Link> to explore more opportunities, view company details and apply.</p><LockKeyhole size={20}/></div>
    <form className="public-job-search op-quick-filters" role="search" aria-label="Find live jobs" onSubmit={submit}>
      <div className="op-search-field"><label htmlFor="public-job-query">Search jobs</label><div className="op-search"><Search size={19} aria-hidden="true"/><input id="public-job-query" maxLength={100} placeholder="Job title, skill or company" value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
      <div className="op-search-field"><label htmlFor="public-job-location">Hiring location</label><div className="op-search"><MapPin size={19} aria-hidden="true"/><input id="public-job-location" maxLength={100} placeholder="City, district, state or area" value={place} onChange={e=>setPlace(e.target.value)}/></div></div>
      <button className="btn primary" type="submit">Find jobs</button>
    </form>
    <div className="op-workspace"><aside className="op-filters" aria-label="Job filters"><div className="op-filter-title"><h3><SlidersHorizontal size={18}/>Refine your search</h3><LockKeyhole size={15}/></div>
      <JobFilters alertId="desktop-filter-alert" login={login}/>
    </aside><section className="op-results" aria-label="Job opportunities"><div className="op-results-head"><div><h2 aria-live="polite">{live ? (current?.page ? `${current.page.total} ${current.page.total === 1 ? 'opportunity' : 'opportunities'}` : 'Job opportunities') : 'Sample opportunities'}</h2></div><button className="public-filter-toggle" onClick={()=>setFiltersOpen(true)} aria-haspopup="dialog"><SlidersHorizontal size={17}/>Filters</button></div>
      {live && !current && <LoadingSkeleton label="Searching job opportunities"/>}
      {live && current?.error && <div className="op-empty" role="alert"><p>Could not load jobs.</p><button className="btn primary" onClick={()=>setRetry(n=>n+1)}>Try again</button></div>}
      <div className="live-opportunity-grid">{rows.map(job=>{
        const locations = live ? formatJobLocations(job) || 'Location not provided' : `${job.city}, India`;
        const jobType = live ? job.job_type : 'Full-time';
        const workplace = live ? job.workplace_type : job.workplace;
        const pay = live ? money(job) : `₹${job.salary.toLocaleString('en-IN')} – ₹${(job.salary+6000).toLocaleString('en-IN')}`;
        const payPeriod = live ? ((job.salary_min || job.salary_max) && job.salary_type) : 'per month';
        return <article className="live-opportunity public-job-row" key={job.id}>
        <span className="live-opportunity-icon"><BriefcaseBusiness size={24}/></span>
        <div className="public-job-content"><span className="op-industry">{job.industry}</span><h3>{job.title}</h3><div className="public-company" aria-label="Company name hidden. Log in to view."><Building2 size={14}/><span aria-hidden="true">Company name hidden</span><LockKeyhole size={12}/></div><div className="public-job-facts"><span><MapPin size={14}/>{locations}</span>{jobType&&<span><Clock3 size={14}/>{jobType}</span>}{workplace&&<span><Building2 size={14}/>{workplace}</span>}{job.experience&&<span>{job.experience}</span>}</div><div className="public-mobile-pay">{pay} {payPeriod&&<small>{payPeriod}</small>}</div><div className="public-mobile-tags">{workplace&&<span><Building2 size={13}/>{workplace}</span>}{jobType&&<span><Clock3 size={13}/>{jobType}</span>}{job.experience&&<span>{job.experience}</span>}</div>{!live&&<div className="op-skills">{job.skills.map(skill=><span key={skill}>{skill}</span>)}</div>}</div>
        <button className="public-mobile-open" aria-label={`View ${job.title}`} onClick={()=>open(job)}><ChevronRight size={22}/></button><div className="public-job-action"><div className="op-salary"><strong>{pay}</strong>{payPeriod&&<span>{payPeriod}</span>}</div>{job.openings>0&&<span className="public-job-openings"><Users size={14}/>{job.openings} openings</span>}<button className="btn op-details-button" onClick={()=>open(job)}>View opportunity <ArrowUpRight size={17}/></button></div>
      </article>;
      })}</div>
      {current?.page && !rows.length && <div className="op-empty"><Search size={28}/><h3>No matching jobs</h3><p>Try another role, skill, or hiring location.</p><button className="btn primary" onClick={()=>setParams({browse:'1'})}>Clear filters</button></div>}
      {current?.page?.last_page > 1 && <nav className="public-jobs-pagination" aria-label="Job pages"><p>Showing {current.page.from}–{current.page.to} of {current.page.total} jobs</p><div><button disabled={current.page.current_page <= 1} onClick={()=>showPage(current.page.current_page-1)}>Previous</button><button disabled={current.page.current_page >= current.page.last_page} onClick={()=>showPage(current.page.current_page+1)}>Next <ChevronRight size={15}/></button></div></nav>}
      <div className="public-jobs-bottom"><LockKeyhole size={22}/><div><strong>Your next opportunity is waiting.</strong><p>Log in to explore current jobs, unlock filters and apply.</p></div><Link className="btn primary" to={login}>Continue with login <ArrowUpRight size={16}/></Link></div>
    </section></div>
  </main><PublicFooter/><Modal open={filtersOpen} onClose={()=>setFiltersOpen(false)} title="More job filters" className="public-filter-drawer"><div className="op-filters"><JobFilters alertId="mobile-filter-alert" login={login}/></div></Modal><Modal open={!!prompt} onClose={()=>setPrompt(false)} title="Log in to view opportunities" className="public-jobs-dialog"><div className="public-login-message"><span><LockKeyhole size={28}/></span><p>See job details and apply for open roles.</p><Link className="btn primary" to={promptLogin}>Log in <ArrowUpRight size={17}/></Link><button onClick={()=>setPrompt(false)}>Keep browsing jobs</button></div></Modal></div>;
}
