import React, {useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowUpRight, BriefcaseBusiness, CalendarDays, CheckCircle2, Send, X} from 'lucide-react';
import axios from 'axios';
import {matchesHiringLocations, matchesJobSearch} from '../../features/jobLocations.mjs';
import {useTranslation} from '../../i18n/LocaleProvider';
import {Modal} from '../../components/UI';
import {WorkspaceAction} from '../../components/WorkspaceUI';
import {OpportunityCard, OpportunityFilters, OpportunityResultsHeader, OpportunitySearch} from '../candidate/OpportunityList';
import {DialogDetails} from '../candidate/JobApplicationDialog';

const empty = {type:'', workplace:'', experience:'', salary:'', industry:'', sharing:''};

function BatchPicker({groups, group, onChange, disabled}) {
    const {t} = useTranslation();
    return <label className="partner-batch-picker">{t('Training batch')}
        <select disabled={disabled} value={group?.id || ''} onChange={e=>onChange(e.target.value)}>
            <option value="">{t('Select batch')}</option>
            {groups.map(b=><option value={b.id} key={b.id}>{b.job_role} · {b.code} · {t('{count} students',{count:b.students})}</option>)}
        </select>
    </label>;
}

export default function PartnerJobs({data}) {
    const {t,intlLocale} = useTranslation();
    const [params,change] = useSearchParams();
    const {groups, jobs, can_share:canShare} = data;
    const group = groups.find(b=>String(b.id)===params.get('batch'));
    const job = jobs.find(j=>String(j.id)===params.get('job'));
    const [query,setQuery] = useState('');
    const [locations,setLocations] = useState([]);
    const [filters,setFilters] = useState(empty);
    const [sort,setSort] = useState(group?'batch':'newest');
    const [busy,setBusy] = useState(false);
    const [error,setError] = useState(false);
    const [saved,setSaved] = useState([]);
    const [limit,setLimit] = useState(12);
    const date = d=>new Date(d+'T00:00:00').toLocaleDateString(intlLocale,{dateStyle:'medium'});
    const shared = j=>Boolean(group && (j.shared.includes(group.id)||saved.includes(j.id+'-'+group.id)));
    const matches = j=>Boolean(group && [group.sector,group.job_role].some(v=>v&&[j.industry,j.title].some(name=>name?.trim().toLowerCase()===v.trim().toLowerCase())));
    const closesEarly = j=>group?.ends_on && j.application_deadline && j.application_deadline<group.ends_on;
    const update = (key,value)=>{
        if(busy)return;
        setError(false);
        const next=new URLSearchParams(params);
        if(value)next.set(key,value);else next.delete(key);
        if(key==='batch'){
            setSort(value?'batch':'newest');
            setFilters(f=>({...f,sharing:''}));
        }
        change(next,{replace:true});
    };
    const share = async()=>{
        if(!group||busy||shared(job)||!canShare)return;
        setBusy(true);
        setError(false);
        try{
            await axios.post('/center-api/jobs/'+job.id+'/share',{batch_id:group.id});
            setSaved(list=>[...list,job.id+'-'+group.id]);
        }catch{setError(true)}finally{setBusy(false)}
    };
    const reset = ()=>{
        setFilters(empty);
        setLocations([]);
        setQuery('');
        setSort(group?'batch':'newest');
    };
    const rows = jobs.filter(j=>matchesJobSearch(j,query,j.title,j.industry,j.skills,j.employer_name)
        && matchesHiringLocations(j,locations)
        && (!filters.industry||filters.industry===j.industry)
        && (!filters.type||filters.type===j.job_type)
        && (!filters.experience||filters.experience===j.experience)
        && (!filters.workplace||filters.workplace===j.workplace_type)
        && (!filters.sharing||!group||shared(j)===(filters.sharing==='shared'))
        && (!filters.salary||(['monthly','fixed'].includes((j.salary_type||'monthly').toLowerCase())&&Number(j.salary_max||j.salary_min)>=Number(filters.salary)))
    ).sort((a,b)=>{
        if(sort==='batch')return Number(matches(b))-Number(matches(a));
        if(sort==='salary')return Number(b.salary_max||b.salary_min||0)-Number(a.salary_max||a.salary_min||0);
        if(sort==='deadline')return (a.application_deadline||'9999').localeCompare(b.application_deadline||'9999');
        return 0;
    });
    const active=Object.entries(filters).filter(([,v])=>v);
    const chip=(key,value)=>{
        if(key==='salary')return t('From ₹{pay} per month',{pay:Number(value).toLocaleString(intlLocale)});
        if(key==='sharing')return t(value==='shared'?'Shared with batch':'Not shared yet');
        return t(value);
    };
    const picker=<BatchPicker groups={groups} group={group} onChange={v=>update('batch',v)} disabled={busy}/>;
    const deadline=j=><span className={closesEarly(j)?'partner-early':''}>
        <CalendarDays size={16}/>{j.application_deadline?t('Apply by ')+date(j.application_deadline):t('Open until filled')}
    </span>;
    return <>
        <OpportunitySearch {...{jobs,query,setQuery,locations,setLocations}} clearSearch={()=>setQuery('')}>
            {picker}
        </OpportunitySearch>
        {group&&<div className="partner-batch-info">
            <b>{group.job_role} · {group.code}</b>
            <span>{t('{count} students',{count:group.students})}</span>
            {group.ends_on&&<span>{t('Training ends: {date}',{date:date(group.ends_on)})}</span>}
            <Link to={'/center/batches/stats?batch='+group.id}>{t('Student progress')} <ArrowUpRight size={15}/></Link>
        </div>}
        {params.has('job')&&!job&&<p role="alert">{t('This job is no longer open.')}</p>}
        <div className="op-workspace">
            <OpportunityFilters {...{jobs,filters,setFilters,reset}}>
                <label>{t('Industry')}<select value={filters.industry} onChange={e=>setFilters({...filters,industry:e.target.value})}>
                    <option value="">{t('All industries')}</option>
                    {[...new Set(jobs.map(j=>j.industry).filter(Boolean))].sort().map(v=><option key={v} value={v}>{t(v)}</option>)}
                </select></label>
                {group&&<label>{t('Batch sharing')}<select value={filters.sharing} onChange={e=>setFilters({...filters,sharing:e.target.value})}>
                    <option value="">{t('All opportunities')}</option>
                    <option value="shared">{t('Shared with batch')}</option>
                    <option value="unshared">{t('Not shared yet')}</option>
                </select></label>}
            </OpportunityFilters>
            <section className="op-results" aria-label={t('Job opportunities')}>
                <OpportunityResultsHeader {...{rows,sort,setSort}} batchSort={!!group}/>
                {!!active.length&&<div className="op-active-filters">
                    {active.map(([key,value])=><button key={key} onClick={()=>setFilters({...filters,[key]:''})}>{chip(key,value)}<X size={13}/></button>)}
                </div>}
                <div className="live-opportunity-grid">
                    {rows.slice(0,limit).map(j=><OpportunityCard key={j.id} job={j} employer={j.employer_name}
                        status={deadline(j)}
                        notice={group&&(matches(j)||shared(j)||closesEarly(j))?<div className="partner-flags">
                            {matches(j)&&<span>{t('Batch match')}</span>}
                            {shared(j)&&<span className="partner-shared"><CheckCircle2 size={15}/>{t('Shared with batch')}</span>}
                            {closesEarly(j)&&<span className="partner-early">{t('Closes before training ends')}</span>}
                        </div>:null}>
                        <WorkspaceAction endIcon={ArrowUpRight} onClick={()=>update('job',j.id)}>
                            {canShare&&!shared(j)?t('Review and share'):t('View opportunity')}
                        </WorkspaceAction>
                    </OpportunityCard>)}
                </div>
                {rows.length>limit&&<WorkspaceAction variant="secondary" onClick={()=>setLimit(limit+12)}>{t('Show more')}</WorkspaceAction>}
                {!rows.length&&<div className="op-empty op-results-empty">
                    <span className="op-empty-icon"><BriefcaseBusiness size={24}/></span>
                    <h3>{jobs.length?t('No matching opportunities'):t('No open jobs from verified employers today.')}</h3>
                    {!!jobs.length&&<WorkspaceAction onClick={reset}>{t('Clear filters')}</WorkspaceAction>}
                </div>}
            </section>
        </div>
        {job&&<Modal open className="op-dialog job-detail-dialog partner-job-dialog" title={job.title} sub={job.employer_name}
            onClose={()=>update('job','')} footer={<div className="op-detail-footer">
                <div>{deadline(job)}</div>
                {canShare&&!shared(job)&&groups.length>0?
                    <WorkspaceAction icon={Send} disabled={busy||!group} onClick={share}>{busy?t('Saving…'):t('Share with batch')}</WorkspaceAction>
                    :<WorkspaceAction variant="secondary" onClick={()=>update('job','')}>{t('Close')}</WorkspaceAction>}
            </div>}>
            <DialogDetails job={job}/>
            {canShare&&<section className="op-detail-section partner-share">
                {groups.length?picker:<Link to="/center/batches?create=1">{t('Create batch')}</Link>}
                {group?.ends_on&&<p>{t('Training ends: {date}',{date:date(group.ends_on)})}</p>}
                {closesEarly(job)&&<strong className="partner-early">{t('Closes before training ends')}</strong>}
                {shared(job)?<div role="status" className="partner-shared"><CheckCircle2 size={16}/>{t('Shared with batch')}</div>
                    :<p>{t('This job will appear on the batch dashboard for students who have not applied. Students choose whether to apply.')}</p>}
                {error&&<div role="alert">{t('Could not share this job. Refresh and try again.')}</div>}
            </section>}
        </Modal>}
    </>;
}
