import {jobPreferences,JobPreferences,JobText} from '../../components/JobTerms.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import { formatJobLocations } from '../../features/jobLocations.mjs';
import React, { useId, useState } from 'react';
import axios from 'axios';
import { ArrowLeft, ArrowUpRight, BadgeCheck, BriefcaseBusiness, Building2, CalendarDays, CheckCircle2, Clock3, FileText, GraduationCap, MapPin, UploadCloud, Users } from 'lucide-react';
import { Modal } from '../../components/UI.jsx';
import './live-opportunities.css';
import './job-details-dialog.css';

export function money(job,t = (value,params)=>value.replace('{amount}',params?.amount ?? '')) {
    const amount = value=>'₹'+Number(value).toLocaleString('en-IN');
    const base = [job.salary_min,job.salary_max].filter(n=>n!=null && n!=='').map(amount).join(' – ');
    const bonus = job.average_incentive!=null ? t('Avg. incentive {amount}',{amount:amount(job.average_incentive)}) : '';
    return [base,bonus].filter(Boolean).join(' + ') || t('Salary negotiable');
}
export const skills = job => String(job.skills || '').split(/[,\n]/).map(s=>s.trim()).filter(Boolean);
function JobActions({job, onApply, disabled}) {
    const {t, intlLocale} = useTranslation();
    const deadline = job.application_deadline && new Date(job.application_deadline.slice(0,10)+'T00:00:00')
        .toLocaleDateString(intlLocale, {day:'numeric', month:'short', year:'numeric'});
    return <div className="op-detail-footer">
        <div><CalendarDays size={17} aria-hidden="true"/>
            <span>{deadline ? <>{t('Apply by')} <strong>{deadline}</strong></> : t('Open until filled')}</span>
        </div>
        <button className="btn primary" disabled={disabled || job.applied} onClick={onApply}>
            {job.applied ? <><CheckCircle2 size={16}/>{t('Already applied')}</>
                : <>{t('Apply for this role')}<ArrowUpRight size={17}/></>}
        </button>
    </div>;
}

function JobDescription({job}) {
    const {t} = useTranslation();
    const sections = [
        ['About the role', job.description,job.description_format],
        ['What you’ll do', job.responsibilities,job.responsibilities_format],
        ['Benefits and support', job.benefits],
    ];
    const jobSkills = [...new Set(skills(job))];
    return <>
        {sections.filter(([,value])=>value).map(([title,value,format])=>
            <section className="op-detail-section" key={title}><h3>{t(title)}</h3><JobText text={value} format={format}/></section>
        )}
        {Boolean(job.night_shift || job.internship_months || job.experience_years || Object.keys(jobPreferences(job)).length) &&
            <section className="op-detail-section">
                <h3>{t('Additional requirements')}</h3>
                {!!job.night_shift && <p>{t('This is a night shift job')}</p>}
                {!!job.internship_months && <p>{t('Internship duration (months)')} · {job.internship_months}</p>}
                {!!job.experience_years && <p>{t('Minimum experience (years)')} · {Number(job.experience_years)}</p>}
                <JobPreferences job={job}/>
            </section>}
        {jobSkills.length > 0 && <section className="op-detail-section">
            <h3>{t('Skills for this role')}</h3>
            <div className="op-skills">{jobSkills.map(skill=><span key={skill}>{skill}</span>)}</div>
        </section>}
    </>;
}

export function DialogDetails({job}) {
    const {t} = useTranslation();
    const facts = [
        [MapPin, 'Hiring locations', formatJobLocations(job, true)],
        [Clock3, 'Employment', t(job.job_type)],
        [Building2, 'Workplace', t(job.workplace_type)],
        [GraduationCap, 'Education', t(job.education)],
        [BriefcaseBusiness, 'Experience', t(job.experience)],
        [Users, 'Openings', job.openings],
    ];
    return <>
        <div className="job-detail-intro">
            <div>{job.industry && <span>{job.industry}</span>}
                <span className="job-detail-verified"><BadgeCheck size={16}/>{t('Verified employer')}</span>
            </div>
            <JobPay job={job}/>
        </div>
        <dl className="job-detail-meta">
            {facts.filter(([, ,value])=>value != null && value !== '').map(([Icon,label,value])=>
                <div key={label}>
                    <dt><Icon size={16} aria-hidden="true"/>{t(label)}</dt>
                    <dd>{value}</dd>
                </div>
            )}
        </dl>
        <JobDescription job={job}/>
    </>;
}

export function JobPay({job}) {
    const {t} = useTranslation();
    const hasPay = [job.salary_min,job.salary_max,job.average_incentive].some(n=>n!=null && n!=='');
    const period = job.salary_type==='Hourly' ? t('hour') : job.salary_type==='Stipend' ? t('Monthly stipend') : t('month');
    return <div className="listing-pay">
        <strong>{money(job,t)}</strong>
        {hasPay && <span> / {period}</span>}
    </div>;
}

export function JobDetails({ job, onApply, disabled = false }) {
    const {t} = useTranslation();
    return <>
        <div className="op-detail-banner"><span className="live-opportunity-icon"><BriefcaseBusiness/></span><div><span className="op-verified"><BadgeCheck size={15}/>{t("Verified employer")}</span><p>{job.industry || t("Career opportunity")}</p></div><div className="op-detail-pay"><JobPay job={job}/></div></div>
        <div className="op-detail-facts">{[[MapPin,'Hiring locations',formatJobLocations(job, true)],[Clock3,'Employment',job.job_type],[Building2,'Workplace',job.workplace_type],[GraduationCap,'Education',job.education],[BriefcaseBusiness,'Experience',job.experience],[Users,'Openings',job.openings]].map(([Icon,label,value])=><div key={label}><Icon size={18}/><div><small>{label}</small><strong>{value || t("Not specified")}</strong></div></div>)}</div>
        <JobDescription job={job}/>
        <JobActions job={job} onApply={onApply} disabled={disabled}/>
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
        } catch(e) { setAnswerErrors(e.response?.data?.errors || {}); setApplyError(e.response?.status===404 ? t('This job is no longer accepting applications.') : e.response?.data?.message || t('Could not submit your application. Your answers are still here; please try again.')); }
        finally { setSubmitting(false); }
    };

    const questions = job.screening_questions || [];
    const resumeOptions = [
        ['profile', FileText, t('Use profile resume'), profileResume || t('No resume saved in your profile.')],
        ['upload', UploadCloud, t('Upload a new resume'), t('PDF, DOC or DOCX · up to 5 MB')],
        ['none', Users, t('Apply without a resume'), t('Use your candidate profile instead.')],
    ];
    const footer = step === 'details' ? <JobActions job={job} onApply={()=>setStep('apply')}/> :
        step === 'apply' && <>
            <button className="application-back" type="button" disabled={submitting} onClick={backToDetails}>
                <ArrowLeft size={16}/>{t('Back to job details')}
            </button>
            <button className="btn primary" type="submit" form={answerId} disabled={submitting}>
                {submitting ? t('Submitting…') : <>{t('Submit application')}<ArrowUpRight size={17}/></>}
            </button>
        </>;

    return <Modal open className={step === 'success' ? 'op-dialog' :
            step === 'apply' ? 'op-dialog job-detail-dialog job-apply-dialog' : 'op-dialog job-detail-dialog'}
        footer={footer} onClose={()=>{if(!submitting)onClose();}}
        title={step === 'success' ? t('Application submitted') : job.title}
        sub={step === 'apply' ? [formatJobLocations(job), t(job.job_type)].filter(Boolean).join(' · ') : undefined}>
        {step==='success' ? <div className="op-success" role="status">
            <CheckCircle2 size={56}/>
            <h3>You’re one step closer.</h3>
            <p>Your application for <strong>{job.title}</strong> has been submitted with your screening answers and selected resume.</p>
            <button className="btn primary" onClick={onClose}>{startWithApplication ? t("Back to job details") : 'Keep exploring'}</button>
        </div> : step==='details' ? <DialogDetails job={job}/> :
            <form id={answerId} className="candidate-screening" onSubmit={apply}>
                <fieldset disabled={submitting}>
                    <legend>{t('Choose your resume')}</legend>
                    <div className="application-resumes">
                        {resumeOptions.map(([value, Icon, title, description])=>
                            <label key={value} className={resumeSource === value ? 'selected' : ''}>
                                <input type="radio" name="resume_source" value={value} checked={resumeSource===value}
                                    disabled={value==='profile' && !profileResume} onChange={()=>setResumeSource(value)}/>
                                <Icon size={19} aria-hidden="true"/>
                                <span><strong>{title}</strong><small>{description}</small></span>
                            </label>
                        )}
                    </div>
                    {resumeSource==='upload' && <label className="application-file">
                        {t('Choose a resume file')}
                        <input type="file" required={!resume} accept=".pdf,.doc,.docx"
                            onChange={e=>setResume(e.target.files[0] || null)}/>
                        {resume && <span>{resume.name}</span>}
                    </label>}
                    {['resume','resume_source'].map(key=>answerErrors[key] && <p role="alert" key={key}>{answerErrors[key][0]}</p>)}
                </fieldset>
                {questions.length > 0 && <fieldset disabled={submitting}>
                    <legend>{t('Screening questions')}</legend>
                    {questions.map((q,i)=>{
                        const field = {
                            id: `${answerId}-${i}`, required: q.required, value: answers[i] ?? '',
                            onChange: e=>setAnswers(a=>({...a,[i]:e.target.value})),
                        };
                        const error = answerErrors[`answers.${i}`]?.[0];
                        return <div className="candidate-screening-field" key={i}>
                            <label htmlFor={field.id}>{i+1}. {q.question}
                                {q.required ? <span className="required-mark" aria-label={t('Required')}>*</span> : <span>{t('Optional')}</span>}
                            </label>
                            {q.type==='yes_no' ? <select {...field}>
                                <option value="">{t('Select your answer')}</option>
                                <option value="Yes">{t('Yes')}</option><option value="No">{t('No')}</option>
                            </select> : q.type==='number' ?
                                <input {...field} type="number" min="0" max="1000000000" step="any"/> :
                                <textarea {...field} rows={3} maxLength={2000} placeholder={t('Share your answer…')}/>}
                            {error && <small role="alert">{error}</small>}
                        </div>;
                    })}
                </fieldset>}
                <p className="application-note">{t('The employer will receive your profile and any resume or answers you include.')}</p>
                {applyError && <p role="alert">{applyError}</p>}
            </form>}
    </Modal>;
}
