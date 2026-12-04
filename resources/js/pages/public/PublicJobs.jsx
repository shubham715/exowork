import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {Link, useNavigate} from 'react-router-dom';
import {ArrowUpRight, BriefcaseBusiness, Building2, ChevronRight, Clock3, LockKeyhole, MapPin, Search, SlidersHorizontal, Users} from 'lucide-react';
import {Modal, PageHead} from '../../components/UI.jsx';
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
const login = '/login?role=candidate&next=%2Fcandidate%2Fopportunities';

function JobFilters({alertId}) {
  return <>      <fieldset disabled aria-describedby={alertId}><legend className="public-jobs-sr">Log in to enable job filters</legend>{[['Location','All locations'],['Job type','All job types'],['Workplace','All workplaces'],['Experience','All experience levels'],['Monthly salary','Any salary']].map(([label,value])=><label key={label}>{label}<select><option>{value}</option></select></label>)}</fieldset>
      <div className="public-filter-alert" id={alertId} role="note"><LockKeyhole size={20}/><strong>Please login to use filters</strong><p>Find roles by location, experience, salary and more.</p><Link to={login}>Log in to unlock filters <ArrowUpRight size={14}/></Link></div></>;
}

export default function PublicJobs() {
  const navigate=useNavigate();
  const [prompt,setPrompt]=useState(false),[query,setQuery]=useState(''),[filtersOpen,setFiltersOpen]=useState(false);
  useEffect(()=>{const controller=new AbortController();axios.get('/candidate-api/profile',{signal:controller.signal}).then(({data})=>{if(data.candidate)navigate('/candidate/opportunities',{replace:true});}).catch(()=>{});return()=>controller.abort();},[navigate]);
  const rows=jobs.filter(job=>`${job.title} ${job.city} ${job.industry} ${job.skills.join(' ')}`.toLowerCase().includes(query.toLowerCase().trim()));
  return <div className="ex-home public-jobs"><PublicHeader/><main className="public-jobs-main live-opportunities">
    <div className="public-jobs-breadcrumb"><Link to="/">Home</Link><ChevronRight size={13}/><span>Find jobs</span></div>
    <div className="op-hero"><PageHead kicker="YOUR NEXT CHAPTER STARTS HERE" title="Work that moves you forward." sub="Explore roles, discover your strengths, and take the next step in your career."/><div className="op-hero-note"><BriefcaseBusiness/><div><strong>A little inspiration. A new beginning.</strong><span>Find your fit with EXOWORK.</span></div></div></div>
    <div className="public-jobs-preview"><span>EXPLORE THE POSSIBILITIES</span><p><Link to={login}>Log in</Link> to explore more opportunities, view company details and apply.</p><LockKeyhole size={20}/></div>
    <div className="op-search"><Search size={21}/><input aria-label="Search jobs" placeholder="Search jobs by title or city" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <div className="op-workspace"><aside className="op-filters" aria-label="Job filters"><div className="op-filter-title"><h3><SlidersHorizontal size={18}/>Refine your search</h3><LockKeyhole size={15}/></div>
      <JobFilters alertId="desktop-filter-alert"/>
    </aside><section className="op-results" aria-label="Job opportunities"><div className="op-results-head"><div><h2>{rows.length} opportunities</h2><p>Find a role that fits your skills and ambitions.</p></div><button className="public-filter-toggle" onClick={()=>setFiltersOpen(true)} aria-haspopup="dialog"><SlidersHorizontal size={17}/>Filters</button></div>
      <div className="live-opportunity-grid">{rows.map(job=><article className="live-opportunity public-job-row" key={job.id}>
        <span className="live-opportunity-icon"><BriefcaseBusiness size={24}/></span>
        <div className="public-job-content"><span className="op-industry">{job.industry}</span><h3>{job.title}</h3><div className="public-company" aria-label="Company name hidden. Log in to view."><Building2 size={14}/><span aria-hidden="true">Company name hidden</span><LockKeyhole size={12}/></div><div className="public-job-facts"><span><MapPin size={14}/>{job.city}, India</span><span><Clock3 size={14}/>Full-time</span><span><Building2 size={14}/>{job.workplace}</span><span>{job.experience}</span></div><div className="public-mobile-pay">₹{job.salary.toLocaleString('en-IN')} – ₹{(job.salary+6000).toLocaleString('en-IN')} <small>/ month</small></div><div className="public-mobile-tags"><span><Building2 size={13}/>{job.workplace}</span><span><Clock3 size={13}/>Full-time</span><span>{job.experience}</span></div><p className="op-excerpt">Build your skills in a collaborative team with room to learn and grow.</p><div className="op-skills">{job.skills.map(skill=><span key={skill}>{skill}</span>)}</div></div>
        <button className="public-mobile-open" aria-label={`View ${job.title}`} onClick={()=>setPrompt(true)}><ChevronRight size={22}/></button><div className="public-job-action"><div className="op-salary"><strong>₹{job.salary.toLocaleString('en-IN')} – ₹{(job.salary+6000).toLocaleString('en-IN')}</strong><span>per month</span></div><span className="public-job-openings"><Users size={14}/>{job.openings} openings</span><button className="btn op-details-button" onClick={()=>setPrompt(true)}>View opportunity <ArrowUpRight size={17}/></button></div>
      </article>)}</div>
      {!rows.length&&<div className="op-empty"><Search size={28}/><h3>No matching jobs</h3><p>Try another role, skill or city.</p><button className="btn primary" onClick={()=>setQuery('')}>Clear search</button></div>}
      <nav className="public-jobs-pagination" aria-label="Job pages"><p>Showing {rows.length} of 20 jobs</p><div>{[1,2,3].map(page=><button key={page} aria-label={`Page ${page}`} aria-current={page===1?'page':undefined} onClick={()=>setPrompt(true)}>{page}</button>)}<span aria-hidden="true">…</span><button onClick={()=>setPrompt(true)}>Next <ChevronRight size={15}/></button></div></nav>
      <div className="public-jobs-bottom"><LockKeyhole size={22}/><div><strong>Your next opportunity is waiting.</strong><p>Log in to explore current jobs, unlock filters and apply.</p></div><Link className="btn primary" to={login}>Continue with login <ArrowUpRight size={16}/></Link></div>
    </section></div>
  </main><PublicFooter/><Modal open={filtersOpen} onClose={()=>setFiltersOpen(false)} title="Refine your search" sub="Find your next opportunity." className="public-filter-drawer"><div className="op-filters"><JobFilters alertId="mobile-filter-alert"/></div></Modal><Modal open={prompt} onClose={()=>setPrompt(false)} title="Please login to view more jobs" sub="Your next chapter starts with a simple step." className="public-jobs-dialog"><div className="public-login-message"><span><LockKeyhole size={28}/></span><p>Explore current opportunities, see company details and find roles that match your skills.</p><Link className="btn primary" to={login}>Log in to explore jobs <ArrowUpRight size={17}/></Link><button onClick={()=>setPrompt(false)}>Keep browsing jobs</button></div></Modal></div>;
}
