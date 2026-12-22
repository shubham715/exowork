import CandidateAvatar from '../../components/CandidateIdentity.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import { formatJobLocations } from '../../features/jobLocations.mjs';
import ShareJobButton from '../../components/ShareJobButton.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import CandidateMilestones from './CandidateMilestones.jsx';
import React,{useEffect,useState,useRef} from 'react';
import axios from 'axios';
import {Link,useNavigate,useOutletContext} from 'react-router-dom';
import {ArrowRight,BriefcaseBusiness,Building2,CalendarDays,CheckCircle2,Clock3,FileText,HeartHandshake,MapPin,RefreshCw,ShieldCheck,UserCheck,UserRoundPen} from 'lucide-react';
import {Panel,Stat,Status,Empty} from '../../components/UI';
import './candidate-dashboard.css';

const label=value=>value?value.replaceAll('_',' '):'Not recorded';
const date=value=>value?new Date(value.length===10?value+'T00:00:00+05:30':value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}):'To be confirmed';
const salary=job=>{const money=n=>'₹'+Number(n).toLocaleString('en-IN');return job.salary_min&&job.salary_max?`${money(job.salary_min)} – ${money(job.salary_max)}`:job.salary_min?`From ${money(job.salary_min)}`:job.salary_max?`Up to ${money(job.salary_max)}`:'Salary not listed'};
export default function CandidateDashboard(){
 const {t} = useTranslation();
 const {candidateProfile}=useOutletContext();
 const nav=useNavigate(),[data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true,inFlight=false;const controller=new AbortController();const load=async()=>{if(inFlight)return;inFlight=true;setLoading(true);try{const response=await axios.get('/candidate-api/dashboard',{signal:controller.signal});if(active){setData(response.data);setError('')}}catch(e){if(active&&!axios.isCancel(e)){if(e.response?.status===401)nav('/login',{replace:true});setData(null);setError(e.response?.status===403?'Your account is unavailable. Please contact EXOWORK support.':'Could not load your dashboard. Please try again.')}}finally{inFlight=false;if(active)setLoading(false)}};load();const visible=()=>{if(document.visibilityState==='visible')load()};window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible);return()=>{active=false;controller.abort();window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible)}},[nav,refresh]);
 const action=(path,text)=><Link className="text-link" to={'/candidate/'+path}>{t(text)} <ArrowRight size={14}/></Link>;
 if(!data)return <div className="candidate-dashboard" aria-busy={loading}>{error?<div role="alert" className="dashboard-error"><p>{error}</p><button className="btn ghost" onClick={()=>setRefresh(x=>x+1)}>{t("Try again")}</button></div>:<LoadingSkeleton label={t("Loading your dashboard…")}/>}</div>;
 const {candidate:c,summary:s,profile:p,next_interview:interview}=data;
 const trainingCenter=data.journey.training_linked&&data.training_center;
 const availability=c.availability==='Yes'?'Available now'
    : c.availability==='No'||(!data.journey.training_linked&&c.availability==='Available after training')?'Currently unavailable'
    : c.availability||'Not recorded';
 const tasks=[];
 if(p.completion<100)tasks.push(['Complete your profile','Add the missing details to help employers assess your profile.','profile']);
 if(c.job_interest_status!=='interested')tasks.push(['Update your job interest','Let EXOWORK know whether you are looking for work.','consent']);
 if(data.recent_applications.some(a=>!a.interview_availability))tasks.push(['Share interview availability','Choose when you can attend an interview for your applications.','interests']);
 if(interview&&!interview.attendance_response)tasks.push(['Respond to your interview','Confirm attendance or tell the team you need help.','interviews']);
 if(s.joining_pending)tasks.push(['Review selection & joining',`${s.joining_pending} placement record(s) awaiting joining. Check your next steps.`,'joining']);
 if(s.check_ins_due)tasks.push(['Employment check-ins due',`${s.check_ins_due} check-in(s) need your response.`,'retention']);
 return <div className="candidate-dashboard" aria-busy={loading}>
  {p.completion<100&&<ProfilePrompt key={c.candidate_code} code={c.candidate_code}/>}
  <div className="dashboard-toolbar"><span>{t("Updated ")}{new Date(data.updated_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})} IST</span><button className="btn ghost" disabled={loading} onClick={()=>setRefresh(x=>x+1)}><RefreshCw size={15}/>{loading?t("Refreshing…"):t("Refresh")}</button></div>
  <section className="candidate-welcome"><div className="candidate-avatar"><CandidateAvatar src={candidateProfile?.photo_url}>{!c.first_name&&<UserCheck aria-hidden="true"/>}{(c.first_name?.[0]||'')+(c.last_name?.[0]||'')}</CandidateAvatar></div><div><span>{c.first_name?t("WELCOME BACK, ")+c.first_name.toLocaleUpperCase():t("Welcome to EXOWORK!")}</span><h1>{t("Your next step starts here.")}</h1><p>{c.candidate_code}{c.candidate_code?' · ':''}{trainingCenter?t('Training center: {name}',{name:trainingCenter}):t("Your candidate workspace")}</p></div><div className="profile-completion"><b>{p.completion}%</b><span>{t("Core profile complete")}</span><i><em style={{width:p.completion+'%'}}/></i></div></section>
  <CandidateMilestones journey={data.journey} profile={p} summary={s}/>
  <div className="dashboard-stats"><Stat icon={BriefcaseBusiness} label={t("Applications")} value={s.applications} meta="Submitted job interests"/><Stat icon={CalendarDays} label={t("Upcoming interviews")} value={s.upcoming_interviews} meta="Scheduled or confirmed"/><Stat icon={UserCheck} label={t("Awaiting joining")} value={s.joining_pending} meta="Selected / joining pending"/><Stat icon={CheckCircle2} label={t("Joined")} value={s.joined} meta="Recorded placements"/></div>
  {interview&&<section className="candidate-alert"><CalendarDays/><div><span>{t("NEXT INTERVIEW · ")}{interview.status.toUpperCase()}</span><h2>{interview.title}</h2><p>{interview.employer_name} · {date(interview.scheduled_at)} · {new Date(interview.scheduled_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})} IST</p><p>{interview.mode}{interview.location?' · '+interview.location:''} · Attendance: {label(interview.attendance_response)}</p></div>{action('interviews','Review interview')}</section>}
  <div className="candidate-grid"><main>
   {!!data.batch_jobs?.length&&<Panel title={t("Jobs shared by your training center")} sub={t("Your batch has been invited to apply.")}><div className="dashboard-records">{data.batch_jobs.map(job=><article key={job.id}><div><h3>{job.title}</h3><p>{formatJobLocations(job)} {job.application_deadline&&t('Apply by ')+date(job.application_deadline)}</p></div>{action('opportunities?job='+job.id,'Review & apply')}</article>)}</div></Panel>}
   <Panel title={t("Your next steps")} sub="Based on your current profile and employment records"><div className="dashboard-records">{tasks.length?tasks.map(([title,description,path])=><article key={path}><div><h3>{t(title)}</h3><p>{t(description)}</p></div>{action(path,'Review')}</article>):<Empty title={t("You are up to date")} sub="Explore opportunities or check back for updates to your applications." action={action('opportunities','Explore jobs')}/>}</div></Panel>
   <Panel title={t("Opportunities for your profile")} sub="Open jobs meeting the platform’s profile eligibility rules; newest first." action={action('opportunities','Browse all jobs')}><div className="candidate-jobs">{data.jobs.map(job=><article key={job.id}><Status tone="matching">{t("Profile eligible")}</Status><h3>{job.title}</h3><span><MapPin/>{formatJobLocations(job)||t("Location not listed")}</span><p>{salary(job)}{job.salary_type?' · '+job.salary_type:''}</p><p>{job.job_type||t("Job type not listed")}</p>{job.application_deadline&&<p>{t("Apply by ")}{date(job.application_deadline)}</p>}<div className="candidate-job-actions">{action('opportunities','Review & apply')}<ShareJobButton job={job}/></div></article>)}</div>{!data.jobs.length&&<Empty title={t("No eligible opportunities right now")} sub="Keep your skills and location preferences current. You can also browse all open jobs." action={action('opportunities','Browse jobs')}/>}</Panel>
   <Panel title={t("Recent applications")} sub={t("Your five most recent submissions")} action={action('interests','View all')}><div className="dashboard-records">{data.recent_applications.map(a=><article key={a.id}><div><h3>{a.title}</h3><p>{a.district||t("Location not listed")} · {date(a.submitted_at)}</p></div><Status>{label(a.status)}</Status></article>)}</div>{!data.recent_applications.length&&<Empty title={t("No applications yet")} sub="Review an opportunity and submit your interest to get started." action={action('opportunities','Find opportunities')}/>}</Panel>
  </main><aside>
   <Panel title={t("Profile readiness")} sub="Completion measures five core profile sections"><div className="candidate-checklist">{p.checks.map(check=><div key={check.label}><span className={check.complete?'ok':''}>{check.complete?<CheckCircle2/>:<Clock3/>}</span><div><b>{check.label}</b><small>{check.complete?t("Complete"):t("Needs attention")}</small></div></div>)}</div>{action('profile','Update profile')}</Panel>
   <Panel title={t("Job search preferences")}><div className="dashboard-details"><p><b>{t("Availability")}</b>{t(availability)}</p><p><b>{t("Job interest")}</b>{label(c.job_interest_status)}</p><p><b>{t("Communication enabled")}</b>{p.communication_channels.length?p.communication_channels.map(label).join(', '):t("No channels enabled")}</p></div>{action('profile','Manage preferences')}</Panel>
   {trainingCenter&&<Panel title={t("Your training center")}><div className="dashboard-details"><Building2/><h3>{trainingCenter}</h3><p>{t(c.training_status)}</p>{c.batch_code&&<p>{t('Batch: {code}',{code:c.batch_code})}</p>}{c.batch_end_date&&<p>{t('Training ends: {date}',{date:date(c.batch_end_date)})}</p>}</div>{action('profile','View your training details')}</Panel>}
   {data.placements.length>0&&<Panel title={t("Selection & joining")}><div className="dashboard-records">{data.placements.map(row=><article key={row.id}><div><h3>{row.title}</h3><p>{label(row.status)}</p><p>{row.joined_on?'Joined: '+date(row.joined_on):'Expected joining: '+date(row.expected_joining_on)}</p></div></article>)}</div>{action('joining','View joining journey')}</Panel>}
   <Panel title={t("Documents & support")}><div className="dashboard-details"><p><FileText/> {p.resume_available?t("Uploaded resume available"):t("No uploaded resume on file")}</p>{action('resume','Open resume builder')}<p><HeartHandshake/> {s.check_ins_due?`${s.check_ins_due} employment check-in(s) due`:t("No employment check-ins due")}</p>{action('retention','Employment check-ins')}<p><ShieldCheck/>{t(" Review your communication and privacy preferences.")}</p>{action('privacy','Privacy & account')}</div></Panel>
  </aside></div>
 </div>;
}

function ProfilePrompt({code}) {
 const {t}=useTranslation();
 const dialog=useRef(null);
 const storageKey='exo-profile-reminder:'+code;
 useEffect(()=>{
   const modal=dialog.current;
   try { if(sessionStorage.getItem(storageKey))return; } catch {}
   modal.showModal();
   return ()=>modal.close();
 },[storageKey]);
 function dismiss(){
   try { sessionStorage.setItem(storageKey,'dismissed'); } catch {}
   dialog.current.close();
 }
 return <dialog ref={dialog} className="candidate-profile-prompt" aria-labelledby="profile-prompt-title" aria-describedby="profile-prompt-benefits" onCancel={dismiss}>
   <header>
     <span><UserRoundPen size={28} aria-hidden="true"/></span>
     <h2 id="profile-prompt-title">{t("Complete your profile")}</h2>
   </header>
   <div id="profile-prompt-benefits">
     <p><BriefcaseBusiness aria-hidden="true"/>{t("Add your skills and preferred location to help employers find you for suitable jobs.")}</p>
     <p><FileText aria-hidden="true"/>{t("Add your education and work experience so EXOWORK can build your resume.")}</p>
   </div>
   <footer>
     <button className="btn ghost" type="button" onClick={dismiss}>{t("Maybe later")}</button>
     <Link className="btn primary" to="/candidate/profile" onClick={dismiss}>{t("Update my profile")} <ArrowRight size={17} aria-hidden="true"/></Link>
   </footer>
 </dialog>;
}
