import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import { formatJobLocations } from '../../features/jobLocations.mjs';
import React, { useId, useState } from 'react';
import axios from 'axios';
import { ArrowLeft, ArrowUpRight, BadgeCheck, BriefcaseBusiness, Building2, CalendarDays, CheckCircle2, Clock3, FileText, GraduationCap, MapPin, UploadCloud, Users } from 'lucide-react';
import { Modal } from '../../components/UI.jsx';
import './live-opportunities.css';

export const money = job => job.salary_min || job.salary_max ? `₹${Number(job.salary_min || job.salary_max).toLocaleString('en-IN')}${job.salary_max && job.salary_min ? ` – ₹${Number(job.salary_max).toLocaleString('en-IN')}` : ''}` : 'Salary negotiable';
export const skills = job => String(job.skills || '').split(/[,\n]/).map(s=>s.trim()).filter(Boolean);
const date = value => value ? new Date(value.slice(0,10)+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}) : 'Open until filled';

export function JobDetails({ job, onApply, disabled = false }) {
    const {t} = useTranslation();
    return <>
        <div className="op-detail-banner"><span className="live-opportunity-icon"><BriefcaseBusiness/></span><div><span className="op-verified"><BadgeCheck size={15}/>{t("Verified employer")}</span><p>{job.industry || t("Career opportunity")}</p></div><div className="op-detail-pay"><strong>{money(job)}</strong><span>{job.salary_type || t("Monthly")}</span></div></div>
        <div className="op-detail-facts">{[[MapPin,'Hiring locations',formatJobLocations(job, true)],[Clock3,'Employment',job.job_type],[Building2,'Workplace',job.workplace_type],[GraduationCap,'Education',job.education],[BriefcaseBusiness,'Experience',job.experience],[Users,'Openings',job.openings]].map(([Icon,label,value])=><div key={label}><Icon size={18}/><div><small>{label}</small><strong>{value || t("Not specified")}</strong></div></div>)}</div>
        {[['About the role',job.description],['What you’ll do',job.responsibilities],['Benefits and support',job.benefits]].filter(([,value])=>value).map(([title,value])=><section className="op-detail-section" key={title}><h3>{title}</h3><p>{value}</p></section>)}
        {!!skills(job).length && <section className="op-detail-section"><h3>Skills for this role</h3><div className="op-skills">{skills(job).map(s=><span key={s}>{s}</span>)}</div></section>}
        <div className="op-detail-footer"><div><CalendarDays size={18}/><span>{t("Apply by ")}<strong>{date(job.application_deadline)}</strong></span></div><button className="btn primary" disabled={disabled || job.applied} onClick={onApply}>{job.applied?<><CheckCircle2 size={16}/>{t("Already applied")}</>:<>{t("Apply for this role")}<ArrowUpRight size={17}/></>}</button></div>
    </>;
}

export default function JobApplicationDialog({ job, profileResume, onClose, onApplied, startWithApplication = false }) {
    const {t} = useTranslation();
    const [step, setStep] = useState(startWithApplication ? 'apply' : 'details');
    const [resumeSource, setResumeSource] = useState(profileResume ? 'profile' : 'none');
    const [resume, setResume] = useState(null);
    const [answers, setAnswers] = useState({});
    const [answerErrors, setAnswerErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [applyError, setApplyError] = useState('');
    const answerId = useId();
    const backToDetails = () => startWithApplication ? onClose() : setStep('details');
    const apply = async e => {
        e.preventDefault(); setSubmitting(true); setAnswerErrors({}); setApplyError('');
        try {
            const {data} = await axios.get('/auth/csrf-token');
            const body = new FormData();
            // Empty arrays must be explicitly serialized for jobs without questions.
            body.append('answers',JSON.stringify((job.screening_questions || []).map((_,i)=>answers[i] ?? '')));
            body.append('resume_source',resumeSource);if(resumeSource==='upload' && resume) body.append('resume',resume);
            await axios.post(`/candidate-api/jobs/${job.id}/apply`, body, {headers:{'X-CSRF-TOKEN':data.csrf_token}});
            onApplied(job.id);
            setStep('success');
        } catch(e) { setAnswerErrors(e.response?.data?.errors || {}); setApplyError(e.response?.status===404 ? 'This job is no longer accepting applications.' : e.response?.data?.message || 'Could not submit your application. Your answers are still here; please try again.'); }
        finally { setSubmitting(false); }
    };

    return <Modal open className="op-dialog" onClose={()=>{if(!submitting)onClose();}}
        title={step==='success'?t("Application submitted"):step==='apply'?'Your next step starts here':job.title}
        sub={step==='apply'?'Complete your application before sending it for review.':undefined}>
        {step==='success' ? <div className="op-success" role="status">
            <CheckCircle2 size={56}/>
            <h3>You’re one step closer.</h3>
            <p>Your application for <strong>{job.title}</strong> has been submitted with your screening answers and selected resume.</p>
            <button className="btn primary" onClick={onClose}>{startWithApplication ? t("Back to job details") : 'Keep exploring'}</button>
        </div> : step==='details' ? <JobDetails job={job} onApply={()=>setStep('apply')}/> :
            <form className="candidate-screening" onSubmit={apply}>
                <button className="op-back" type="button" disabled={submitting} onClick={backToDetails}><ArrowLeft size={16}/>{t("Back to job details")}</button><div className="op-application-role"><BriefcaseBusiness size={20}/><div><strong>{job.title}</strong><span>{[formatJobLocations(job), job.job_type].filter(Boolean).join(' · ')}</span></div></div>
                <fieldset disabled={submitting}><legend><span className="op-step">1</span>Choose your resume</legend><p>Your candidate profile is included with every application.</p><div className="op-resume-options">{[['profile',FileText,'Use profile resume',profileResume?'Attach the resume saved to your profile.':'No resume is available in your profile.'],['upload',UploadCloud,'Upload a latest resume','PDF, DOC or DOCX · up to 5 MB'],['none',Users,'Continue with my profile','Submit your candidate profile without a resume.']].map(([value,Icon,title,description])=><label className={resumeSource===value?'selected':''} key={value}><input type="radio" name="resume_source" value={value} checked={resumeSource===value} disabled={value==='profile' && !profileResume} onChange={()=>setResumeSource(value)}/><Icon size={21}/><span><strong>{title}</strong><small>{description}</small></span></label>)}</div>
                {resumeSource==='upload' && <label className="op-upload"><UploadCloud size={25}/><strong>{resume?.name || 'Choose a resume file'}</strong><input type="file" required accept=".pdf,.doc,.docx" onChange={e=>{const file=e.target.files[0];setResume(file || null);}}/></label>}
                {['resume','resume_source'].map(key=>answerErrors[key] && <p role="alert" key={key}>{answerErrors[key][0]}</p>)}</fieldset>
                <fieldset disabled={submitting}><legend><span className="op-step">2</span>{t("Screening questions")}</legend><p>{job.screening_questions?.length?'The employer has a few questions about your fit for this role.':'This employer has not added screening questions for this role.'}</p>
                {(job.screening_questions || []).map((q,i)=><div className="candidate-screening-field" key={i}><label htmlFor={`${answerId}-${i}`}>{i+1}. {q.question}<span>{q.required?t("Required"):t("Optional")}</span></label>
                    {q.type==='yes_no' ? <select id={`${answerId}-${i}`} required={q.required} value={answers[i] ?? ''} onChange={e=>setAnswers(a=>({...a,[i]:e.target.value}))}><option value="">Select your answer</option><option>Yes</option><option>No</option></select> : q.type==='number' ? <input id={`${answerId}-${i}`} type="number" min="0" max="1000000000" step="any" required={q.required} value={answers[i] ?? ''} onChange={e=>setAnswers(a=>({...a,[i]:e.target.value}))}/> : <textarea id={`${answerId}-${i}`} rows={3} maxLength={2000} placeholder="Share your answer…" required={q.required} value={answers[i] ?? ''} onChange={e=>setAnswers(a=>({...a,[i]:e.target.value}))}/>}
                    {answerErrors[`answers.${i}`] && <small role="alert">{answerErrors[`answers.${i}`][0]}</small>}
                </div>)}</fieldset>
                {applyError && <p role="alert">{applyError}</p>}<div className="op-submit"><p>Review your answers before submitting. Your profile, answers and chosen resume will be shared for application review.</p><button className="btn primary" type="submit" disabled={submitting}>{submitting?t("Submitting…"):<>{t("Submit application")}<ArrowUpRight size={17}/></>}</button></div>
            </form>}
    </Modal>;
}
