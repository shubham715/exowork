import React,{useEffect,useState} from 'react';
import axios from 'axios';
import {Link,useNavigate} from 'react-router-dom';
import {Users,CalendarDays,BriefcaseBusiness,Plus,ArrowRight,Mail,UserPlus,Layers3,RefreshCw,CheckCircle2,Clock3,CalendarRange,GraduationCap,ChartNoAxesColumn,FileUp,ClipboardList,CalendarClock,UserCheck,FileWarning,CalendarCheck,ArrowUpRight} from 'lucide-react';
import {WorkspaceAction as Action,WorkspaceStats,WorkspaceHeader} from '../../components/WorkspaceUI';
import {Panel} from '../../components/UI';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import {useTranslation} from '../../i18n/LocaleProvider';
import './partner.css';

function Tile({icon:Icon,tone='blue'}){
 return <span aria-hidden="true" className={'tp-tile tp-'+tone}><Icon size={18}/></span>;
}

function BatchTimelineRow({batch:b,today}){
 const {t,intlLocale}=useTranslation();
 const n=value=>Number(value).toLocaleString(intlLocale);
 const date=value=>value?new Date(value+'T00:00:00').toLocaleDateString(intlLocale,{day:'numeric',month:'short',year:'numeric'}):t('Date not set');
 const days=(Date.parse(b.ends_on)-Date.parse(today))/86400000;
 const span=(Date.parse(b.ends_on)-Date.parse(b.starts_on))/86400000;
 const done=b.status==='completed'||days<0;
 const upcoming=!done&&b.starts_on>today;
 const progress=done?100:upcoming?0:span>0?Math.min(100,Math.max(0,100-days*100/span)):null;
 const stage=done?'ended':upcoming?'upcoming':days<=15?'soon':'active';
 const Badge=done?CheckCircle2:upcoming?CalendarClock:Clock3;
 const status=done?t('Ended'):upcoming?t('Upcoming'):days===0?t('Ends today'):days===1?t('1 day left'):Number.isFinite(days)?t('{days} days left',{days:n(days)}):t('Date not set');
 const details='/center/batches/stats?batch='+b.id;
 return <article className={'tp-item tp-batch tp-batch-'+stage}>
  <div className="tp-batch-heading">
   <div><Link to={details}>{b.job_role}</Link><small>{b.code}</small></div>
   <span className="tp-batch-state"><Badge size={15} aria-hidden="true"/>{status}</span>
  </div>
  {progress!=null&&<div className="tp-bar" role="progressbar" aria-label={t('Training period')} aria-valuenow={Math.round(progress)}><i style={{width:progress+'%'}}/></div>}
  <div className="tp-batch-facts">
   <span><CalendarDays size={15}/>{date(b.starts_on)} – {date(b.ends_on)}</span>
   <span><Users size={15}/>{b.capacity?t('{count} of {capacity} students',{count:n(b.candidate_count),capacity:n(b.capacity)}):t('{count} students',{count:n(b.candidate_count)})}</span>
   <span className={b.ready_count>0?'tp-ready':''}><UserCheck size={16}/>{t('{count} job ready',{count:n(b.ready_count)})}</span>
  </div>
  <div className="tp-actions">
   {!done&&(!b.capacity||b.capacity>b.candidate_count)&&<Link to={'/center/candidates?invite='+b.id}><Mail size={15}/>{t('Invite students')}</Link>}
   <Link to={'/center/jobs?batch='+b.id}><BriefcaseBusiness size={15}/>{t('Find jobs')}</Link>
   <Link to={details}><ChartNoAxesColumn size={16}/>{t('Student progress')}</Link>
  </div>
 </article>;
}

export default function CenterDashboard(){
 const {t,intlLocale}=useTranslation(), nav=useNavigate();
 const [data,setData]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
   const controller=new AbortController();
   setError(false);
   axios.get('/center-api/dashboard',{signal:controller.signal}).then(r=>setData(r.data)).catch(e=>{
     if(e.response?.status===401)nav('/login',{replace:true});
     else if(!axios.isCancel(e))setError(true);
   });
   return ()=>controller.abort();
 },[retry,nav]);
 if(error)return <div role="alert">{t('Could not load your dashboard.')} <button className="btn ghost" onClick={()=>setRetry(n=>n+1)}><RefreshCw/>{t('Retry')}</button></div>;
 if(!data)return <LoadingSkeleton label={t('Loading your dashboard…')}/>;
 const {center:c,metrics:m,batches,jobs,scheduled,supply}=data;
 const n=value=>Number(value).toLocaleString(intlLocale);
 const date=value=>value?new Date(value+'T00:00:00').toLocaleDateString(intlLocale,{day:'numeric',month:'short',year:'numeric'}):t('Date not set');
 const total=supply.reduce((sum,b)=>sum+Number(b.candidates),0);
 const verified=c.status==='verified'||(c.status==='active'&&c.verified_at);
 const rate=m.candidates?Math.round(m.joined*100/m.candidates):0;
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
 const link=(path,label)=><Link className="tp-link" to={'/center/'+path}>{t(label)} <ArrowRight size={15}/></Link>;
 const demand=data.demand||[];
 const openings=demand.reduce((sum,row)=>sum+Number(row.positions),0);
 const showDemand=openings>0&&!m.joined&&!m.applied&&!m.interviews&&!m.pending_joins;
 const sectors=demand.slice(0,4);
 if(demand.length>4)sectors.push({industry:t('Other sectors'),positions:demand.slice(4).reduce((sum,row)=>sum+Number(row.positions),0)});
 const palette=['#62dbba','#85afff','#eeb875','#c9affe','#9fb5cb'];
 let offset=0;
 const chart=sectors.map(({positions},i)=>{
   const start=offset;
   offset+=positions/openings*100;
   return palette[i]+' '+start+'% '+offset+'%';
 }).join(',');
 const actions=[
  [m.interviews_tomorrow,'Interviews tomorrow','interviews?follow=1',CalendarClock,'amber'],
  [m.pending_joins,'Pending joining','placements?follow=1',BriefcaseBusiness,'teal'],
  [m.incomplete_profiles,'Missing resume or consent','candidates?review=1',FileWarning,'amber'],
  [total,'Finishing in 30 days','pipeline',GraduationCap,'violet']
 ];
 return <div className="tp-home">
  <WorkspaceHeader title={t('Training overview')} description={c.name+' · '+c.code+' · '+(verified?t('Verified'):t(c.status==='active'?'Pending review':c.status))}>
    <Action variant="secondary" to="/center/batches?create=1" icon={Plus}>{t('Create batch')}</Action>
    <Action variant="secondary" to="/center/candidates/new" icon={UserPlus}>{t('Register candidate')}</Action>
    <Action to={'/center/candidates?invite='} icon={Mail}>{t('Invite students')}</Action>
  </WorkspaceHeader>
  <WorkspaceStats items={[
    {icon:Users,label:t('Students'),value:n(m.candidates),meta:t('{count} job ready',{count:n(m.ready_pool)})},
    {icon:Layers3,tone:'violet',label:t('Training batches'),value:n(m.batches),meta:total===1?t('1 student finishing in 30 days'):t('{count} students finishing in 30 days',{count:n(total)})},
    {icon:BriefcaseBusiness,tone:'teal',label:t('Open jobs'),value:n(m.jobs),meta:openings===1?t('1 opening'):t('{count} openings',{count:n(openings)})},
    {icon:CalendarDays,tone:'amber',label:t('Upcoming interviews'),value:n(m.interviews),meta:m.interviews_tomorrow===1?t('1 student tomorrow'):t('{count} students tomorrow',{count:n(m.interviews_tomorrow)})}
  ]}/>
  <div className="tp-grid tp-summary">
   <section className="tp-chart">
    {showDemand?<><div className="tp-row"><h2>{t('Hiring by industry')}</h2><Link to="/center/jobs">{t('Find jobs')} <ArrowRight size={15}/></Link></div>
    <div className="tp-plot">
      <div className="tp-ring" style={{background:'conic-gradient('+chart+')'}}><div><strong>{n(openings)}</strong>{t('Openings')}</div></div>
      <div>{sectors.map((sector,i)=><div key={i}>
       <div className="tp-row">{sector.industry||t('Other')}<b>{n(sector.positions)}</b></div>
       <div className="tp-bar"><i style={{background:palette[i],width:sector.positions*100/openings+'%'}}/></div>
      </div>)}</div>
    </div><small>{t('Open positions across verified employers.')}</small></>:<>
    <div className="tp-row"><h2>{t('Placement progress')}</h2><Link to="/center/performance">{t('Performance')} <ArrowRight size={15}/></Link></div>
    <div className="tp-plot">
     <div className="tp-ring" style={{'--rate':rate+'%'}}><div><strong>{m.candidates?n(rate)+'%':'—'}</strong>{t('Joined')}</div></div>
     <div>{[['Available now',m.available],['Applied',m.applied],['Pending joining',m.pending_joins],['Joined',m.joined]].map(([label,v])=><div key={label}><div className="tp-row">{t(label)}<b>{n(v)}</b></div><div className="tp-bar"><i style={{width:(m.candidates?v*100/m.candidates:0)+'%'}}/></div></div>)}</div>
    </div>
    <small>{t('Students can appear in more than one group.')}{c.placement_commitment_percent!=null&&' · '+t('Placement target {rate}%',{rate:c.placement_commitment_percent})}</small>
   </>}
   </section>
   {m.enrolled===0&&!actions.some(([v])=>v)?<Panel title={<><Tile icon={ClipboardList} tone="blue"/>{t('Set up your batch')}</>}>
     <ol className="tp-setup-roadmap">
      {[
       [m.batches?'Training batches':'Create batch',m.batches?'batches':'batches?create=1',Layers3,'violet'],
       ['Invite students','candidates?invite=',Mail,'blue'],
       ['Register candidate','candidates/new',UserPlus,'teal'],
       ['Import candidates','candidates?import=1',FileUp,'amber']
      ].map(([label,path,icon,tone])=>(
       <li key={path}>
        <Link className="tp-task" to={'/center/'+path}>
         <Tile icon={icon} tone={tone}/>
         <span>{t(label)}</span>
         <ArrowRight size={16} aria-hidden="true"/>
        </Link>
       </li>
      ))}
     </ol>
   </Panel>:<Panel title={<><Tile icon={ClipboardList} tone="blue"/>{t('Follow up')}</>}>{actions.map(([count,label,path,icon,tone])=><Link className="tp-task" key={path} to={'/center/'+path}><Tile icon={icon} tone={tone}/>{t(label)}<b>{n(count)}</b><ArrowRight size={16}/></Link>)}</Panel>}
  </div>
  <div className="tp-grid">
   <Panel title={<><Tile icon={CalendarRange} tone="violet"/>{t('Batch timeline')}</>} action={link('batches','All batches')}>
    {batches.map(b=><BatchTimelineRow key={b.id} batch={b} today={today}/>)}
    {!batches.length&&<div className="tp-item"><p>{t('Create a batch to invite students and track training dates.')}</p>{link('batches?create=1','Create batch')}</div>}
   </Panel>
   <div>
    <Panel title={<><Tile icon={CalendarClock} tone="amber"/>{t('Next interviews')}</>} action={link('interviews','Schedule')}>
     {scheduled.map(i=><div key={i.id} className="tp-item tp-record"><Tile icon={CalendarCheck} tone="amber"/><div><b>{i.first_name} {i.last_name}</b><small>{[i.title,i.batch_code].filter(Boolean).join(' · ')}</small><small>{new Date(i.scheduled_at.replace(' ','T')+'Z').toLocaleString(intlLocale,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})} IST</small></div></div>)}
     {!scheduled.length&&<div className="tp-item">{t('No interviews scheduled. Share a job to encourage applications.')}</div>}
    </Panel>
    <Panel title={<><Tile icon={BriefcaseBusiness} tone="teal"/>{t('Open jobs')}</>} action={link('jobs','All jobs')}>
     {jobs.map(job=><Link className="tp-item tp-record" key={job.id} to={'/center/jobs?job='+job.id}><div><b>{job.title}</b><small>{[job.employer_name,job.district,job.state].filter(Boolean).join(' · ')}</small><small>{Number(job.openings)===1?t('1 opening'):t('{count} openings',{count:n(job.openings)})}{job.application_deadline&&' · '+t('Apply by ')+date(job.application_deadline)}</small></div><ArrowUpRight size={17}/></Link>)}
     {!jobs.length&&<div className="tp-item">{t('No open jobs from verified employers today.')}</div>}
    </Panel>
   </div>
  </div>
 </div>;
}
