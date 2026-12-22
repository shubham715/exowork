import React, {useState} from 'react';
import {BadgeCheck, BriefcaseBusiness, Building2, CheckCircle2, ChevronDown, Clock3, FileText, MapPin, Search, SlidersHorizontal, Users, X} from 'lucide-react';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {formatJobLocations} from '../../features/jobLocations.mjs';
import HiringLocationFilter from '../../components/HiringLocationFilter.jsx';
import {JobPay, skills} from './JobApplicationDialog.jsx';
import './candidate-job-list.css';

function EmployerLogo({ initial, url }) {
    const [failedUrl, setFailedUrl] = useState(null);
    return <span className="listing-logo" aria-hidden="true">
        {url && url !== failedUrl
            ? <img src={url} alt="" loading="lazy" onError={()=>setFailedUrl(url)}/>
            : initial || <Building2 size={21}/>}
    </span>;
}

export function OpportunityCard({job, cardRef, employer, status, notice, children}) {
    const {t} = useTranslation();
    const jobSkills = [...new Set(skills(job))].slice(0, 5);
    const facts = [
        [MapPin, formatJobLocations(job)],
        [BriefcaseBusiness, t(job.experience)],
        [Clock3, t(job.job_type)],
        [Building2, t(job.workplace_type)],
    ];
    return <article ref={cardRef} className="candidate-job">
        <div className="listing-heading">
            <div className="listing-identity">
                <EmployerLogo initial={job.employer_initial || employer?.trim().charAt(0).toUpperCase()} url={job.employer_logo_url}/>
                <div>
                    <h3>{job.title}</h3>
                    <div className="listing-source">
                        {employer && <span>{employer}</span>}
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
        {notice}
        <div className="listing-footer">
            <div className="listing-status">
                {job.openings != null && <span><Users size={16}/>{Number(job.openings) === 1
                    ? t('1 opening') : t('{count} openings', {count: job.openings})}</span>}
                {status}
                {job.applied && <span className="listing-applied"><CheckCircle2 size={16}/>{t('Applied')}</span>}
            </div>
            <div className="listing-actions">
                {children}
            </div>
        </div>
    </article>;
}

export function OpportunitySearch({jobs, query, setQuery, clearSearch, locations, setLocations, children}) {
    const {t} = useTranslation();
    return (
        <div className="op-quick-filters">
            <div className="op-search-field"><label htmlFor="op-search-query">{t('Search opportunities')}</label><div className="op-search"><Search size={21} aria-hidden="true"/><input id="op-search-query" placeholder={t('Job title, skill, industry or location')} value={query} onChange={e=>setQuery(e.target.value)}/>{query && <button aria-label={t("Clear search")} onClick={clearSearch}><X size={18}/></button>}</div></div>
            <HiringLocationFilter jobs={jobs} value={locations} onChange={setLocations}/>
            {children}
        </div>
    );
}

export function OpportunityFilters({jobs, filters, setFilters, reset, children}) {
    const {t} = useTranslation();
    const [filtersOpen, setFiltersOpen] = useState(false);
    const options = key => [...new Set((jobs || []).map(job => job[key]).filter(Boolean))].sort();
    return <aside className="op-filters"><div className="op-filter-title">
            <h3><SlidersHorizontal size={18}/>{t('Filters')}</h3>
            <button className="filter-toggle" aria-expanded={filtersOpen} aria-controls="job-filters" onClick={()=>setFiltersOpen(!filtersOpen)}>
                <SlidersHorizontal size={17}/>{t('Filters')}<ChevronDown size={16}/>
            </button><button onClick={reset}>{t("Reset")}</button></div>
            <div id="job-filters" className={filtersOpen ? 'is-open' : ''}>
            {[['type','Job type','job_type','All job types'],['workplace','Workplace','workplace_type','All workplaces'],['experience','Experience','experience','All experience levels']].map(([key,label,field,placeholder])=><label key={key}>{t(label)}<select value={filters[key]} onChange={e=>setFilters(f=>({...f,[key]:e.target.value}))}><option value="">{t(placeholder)}</option>{options(field).map(v=><option key={v} value={v}>{t(v)}</option>)}</select></label>)}
            <label>{t("Monthly salary")}<select value={filters.salary} onChange={e=>setFilters(f=>({...f,salary:e.target.value}))}><option value="">{t('Any salary')}</option><option value="15000">{t('₹15,000 and above')}</option><option value="20000">{t('₹20,000 and above')}</option><option value="30000">{t('₹30,000 and above')}</option><option value="50000">{t('₹50,000 and above')}</option></select></label>
            {children}
            </div>
        </aside>;
}

export function OpportunityResultsHeader({rows, resultsHeading, sort, setSort, batchSort=false}) {
    const {t} = useTranslation();
    return (
            <div className="op-results-head">
                <h2 ref={resultsHeading} tabIndex={-1} aria-live="polite">{rows ? (rows.length === 1 ? t('1 opportunity') : t('{count} opportunities', {count: rows.length})) : t('Opportunities')}</h2>
                {rows?.length > 0 && <label>{t("Sort by ")}<select aria-label={t('Sort opportunities')} value={sort} onChange={e=>setSort(e.target.value)}>{batchSort && <option value="batch">{t('Batch matches first')}</option>}<option value="newest">{t('Newest first')}</option><option value="salary">{t('Highest salary')}</option><option value="deadline">{t('Closing soon')}</option></select></label>}
            </div>
    );
}
