import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Download, RotateCcw, ChevronLeft, ChevronRight, CircleCheck, CircleX, Clock3 } from 'lucide-react';
import { Panel, Status } from '../../components/UI.jsx';
import '../../data-tables.css';
import WhatsAppMessage from '../../components/WhatsAppMessage.jsx';
import CandidatePool from './CandidatePool.jsx';
import { WorkspaceStats } from '../../components/WorkspaceUI.jsx';
import { InterviewSelection, attendanceLabel } from './InterviewPipeline.jsx';
import {parseTimestamp,upcomingInterviews,screeningAnswers} from './employer-workflow-utils.mjs';

export const formatSchedule = value => value ? parseTimestamp(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Not scheduled';
export const csvCell = value => '"'+String(value ?? '').replace(/^[\s]*[=+@-]/, "'").replaceAll('"','""')+'"';

export function HiringOverview({ data, compact = false }) {
    const upcoming = upcomingInterviews(data.interviews);
    const cards = [
        ['Active jobs', data.summary.active_jobs, 'View hiring requirements', 'jobs'],
        ['Drafts to complete', data.summary.draft_jobs, 'Continue a saved requirement', 'jobs?status=draft'],
        ['Candidates in your pool', data.summary.candidates, 'Review your candidate pool', 'talent'],
        ['Scheduled interviews', upcoming.length, 'View interview schedule', 'interviews'],
    ];
    return <>
        {!compact && <div className="employer-metrics">{cards.map(([label, count, detail, route]) => <Link key={label} to={`/employer/${route}`}><span>{label}</span><strong>{count}</strong><small>{detail} →</small></Link>)}</div>}
        <div className="employer-work-grid">
            <Panel title="Hiring priorities" sub="Keep your next hiring action in view.">
                <div className="employer-priorities">
                    {data.employer.status !== 'verified' && <Link to="/employer/onboarding"><b>Complete company verification</b><span>Review your company details and approval status →</span></Link>}
                    <Link to="/employer/jobs?status=draft"><b>{data.summary.draft_jobs} job drafts</b><span>Complete requirements and preview before publishing →</span></Link>
                    <Link to="/employer/joining"><b>{data.placements.filter(r => !r.joined_on && ['selected','joining_pending'].includes(r.status)).length} candidates awaiting joining</b><span>Track staff-confirmed outcomes and joining dates →</span></Link>
                </div>
            </Panel>
            <Panel title="Next interviews" sub="Interview times shown in India Standard Time." action={<Link className="text-link" to="/employer/interviews">View all →</Link>}>
                {upcoming.length ? upcoming.slice(0,3).map(r => <div className="employer-agenda" key={r.id}><div><b>{r.first_name} {r.last_name}</b><p>{r.title}</p><small>{formatSchedule(r.scheduled_at)} · {r.mode || 'Mode pending'}</small></div><Status tone={r.status}>{r.status}</Status></div>) : <div className="employer-quiet"><b>No interviews scheduled</b><p>EXOWORK will release candidate details here once interviews are scheduled.</p></div>}
            </Panel>
        </div>
    </>;
}

export function HiringTable({ page, data }) {
    return page === 'talent' ? <CandidatePool data={data}/> : <HiringRecords page={page} data={data}/>;
}

function HiringRecords({ page, data }) {
    const {t} = useTranslation();
    const location = useLocation();
    const [query, setQuery] = useState(''), [job, setJob] = useState(new URLSearchParams(location.search).get('job') || ''), [status, setStatus] = useState(''), [current, setCurrent] = useState(1), [selected, setSelected] = useState([]), [response,setResponse]=useState('');
    const interview = ['talent', 'interviews'].includes(page);
    const source = interview ? data.interviews : page==='history'?data.placements.filter(r=>r.joined_on||r.status==='rejected'):data.placements;
    useEffect(()=>{setQuery('');setJob(new URLSearchParams(location.search).get('job')||'');setStatus('');setResponse('');setCurrent(1);setSelected([]);},[location.key]);
    // Keep one row per candidate and job, preserving distinct applications.
    const records = page === 'talent' ? Array.from(new Map(source.map(r => [r.application_id, r])).values()) : source;
    const rows = records.filter(r => (!job || String(r.job_post_id) === job) && (!status || r.status === status) && (!response || (r.attendance_response || 'pending')===response) && `${r.first_name} ${r.last_name} ${r.title}`.toLowerCase().includes(query.toLowerCase()));
    const pages = Math.max(1, Math.ceil(rows.length / 20)), activePage = Math.min(current, pages), visible = rows.slice((activePage-1)*20, activePage*20);
    const change = setter => e => { setter(e.target.value); setCurrent(1); setSelected([]); };
    const toggle = id => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s,id]);
    const exportRows = () => {
        const chosen = rows.filter(r => selected.includes(r.id));
        const fields = ['Candidate','Job','Status',interview ? 'Interview (IST)' : 'Expected joining',interview ? 'Mode / location' : 'Joined'];
        const lines = [fields, ...chosen.map(r => [`${r.first_name} ${r.last_name}`,r.title,r.status,interview ? formatSchedule(r.scheduled_at) : r.expected_joining_on,interview ? `${r.mode || ''} / ${r.location || ''}` : r.joined_on])];
        const url = URL.createObjectURL(new Blob(['\ufeff'+lines.map(row => row.map(csvCell).join(',')).join('\r\n')], {type:'text/csv;charset=utf-8'}));
        const a = document.createElement('a'); a.href=url; a.download=`exowork-${page}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return <Panel title={page === 'talent' ? 'Released candidate pool' : page === 'interviews' ? t("Interview schedule") : page==='history'?'Completed hiring outcomes':'Selection and joining records'} sub={interview?'Track attendance responses, then record selection after the interview.':'Track selection, expected joining and confirmed joining for your company.'}>
        {interview&&<WorkspaceStats items={[
            {icon:CircleCheck,label:'Accepted',value:records.filter(r=>(!job||String(r.job_post_id)===job)&&r.attendance_response==='confirmed').length,tone:'green'},
            {icon:CircleX,label:'Declined by candidate',value:records.filter(r=>(!job||String(r.job_post_id)===job)&&r.attendance_response==='cannot_attend').length,tone:'red'},
            {icon:Clock3,label:'Pending response',value:records.filter(r=>(!job||String(r.job_post_id)===job)&&!r.attendance_response).length,meta:`${records.filter(r=>(!job||String(r.job_post_id)===job)&&r.attendance_response==='needs_help').length} candidates need help`,tone:'amber'},
        ]}/>}
        <div className={`employer-list-filters ${interview?'employer-interview-filters':''}`}>
            <label>{t("Search candidates")}<input placeholder="Search candidate name or job" value={query} onChange={change(setQuery)}/></label>
            <label>{t("Job requirement")}<select value={job} onChange={change(setJob)}><option value="">All jobs</option>{data.jobs.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
            <label>{t("Status")}<select value={status} onChange={change(setStatus)}><option value="">{t("All statuses")}</option>{[...new Set(records.map(r=>r.status))].map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select></label>
            {interview&&<label>{t("Attendance response")}<select value={response} onChange={change(setResponse)}><option value="">All responses</option><option value="confirmed">{t("Accepted")}</option><option value="cannot_attend">{t("Declined")}</option><option value="pending">{t("Pending")}</option><option value="needs_help">{t("Needs help")}</option></select></label>}
        </div>
        <div className="employer-bulk"><span aria-live="polite">{selected.length ? `${selected.length} selected` : `${rows.length} records`} · 20 per page</span>{interview&&<InterviewSelection interviews={rows.filter(r=>selected.includes(r.id))}/>}<button className="btn ghost" disabled={!selected.length} onClick={exportRows}><Download size={16}/>{t("Export selected")}</button>{selected.length > 0 && <button className="btn ghost" onClick={()=>setSelected([])}><RotateCcw size={16}/>{t("Clear selection")}</button>}</div>
        {!visible.length ? <div className="employer-empty"><h3>{records.length ? 'No records match your filters' : 'No hiring records yet'}</h3><p>{records.length ? 'Try another name, job or status.' : 'Schedule interviews from your job’s shortlist to see candidates and their attendance responses here.'}</p>{records.length > 0 && <button className="btn ghost" onClick={()=>{setQuery('');setJob('');setStatus('');}}><RotateCcw size={16}/>{t("Clear filters")}</button>}</div> : <div className="data-table"><table><thead><tr><th><input type="checkbox" aria-label={t("Select this page")} checked={visible.every(r=>selected.includes(r.id))} onChange={e=>setSelected(s=>e.target.checked ? [...new Set([...s,...visible.map(r=>r.id)])] : s.filter(id=>!visible.some(r=>r.id===id)))}/></th><th>{t("Candidate")}</th><th>{t("Job requirement")}</th><th>{interview ? 'Interview (IST)' : 'Joining dates'}</th><th>{interview ? 'Mode and location' : t("Outcome")}</th><th>{t("Status")}</th>{interview&&<th>{t("Attendance response")}</th>}<th>WhatsApp</th></tr></thead><tbody>{visible.map(r=><tr key={r.id} className={selected.includes(r.id)?'selected':''}><td><input type="checkbox" aria-label={`Select ${r.first_name} ${r.last_name} for ${r.title}`} checked={selected.includes(r.id)} onChange={()=>toggle(r.id)}/></td><td><strong>{r.first_name} {r.last_name}</strong></td><td>{r.title}{interview && r.application_id && <div><a href={`/employer-api/applications/${r.application_id}/resume`}>{t("Download application resume")}</a></div>}{interview && r.screening_answers && <details><summary>{t("Screening answers")}</summary>{screeningAnswers(r.screening_answers).map((q,i)=><div key={i} style={{marginTop:10,whiteSpace:'pre-wrap'}}><strong>{q.question}</strong><p>{q.answer === null || q.answer === '' ? 'Not answered (optional)' : q.answer}</p></div>)}</details>}</td><td>{interview ? formatSchedule(r.scheduled_at) : <><div>Expected: {r.expected_joining_on || t("Pending")}</div><small>{t("Joined: ")}{r.joined_on || 'Not confirmed'}</small></>}</td><td>{interview ? <>{r.mode || t("Pending")}<small>{r.location || 'Location pending'}</small></> : r.joined_on ? 'Joining confirmed' : 'Staff confirmation'}</td><td><Status tone={r.status}>{r.status.replaceAll('_',' ')}</Status></td>{interview&&<td><span className={`status ${r.attendance_response==='confirmed'?'approved':r.attendance_response==='cannot_attend'?'rejected':'pending'}`}>{attendanceLabel(r.attendance_response)}</span>{r.attendance_responded_at&&<small>{formatSchedule(r.attendance_responded_at)}</small>}</td>}<td>{r.candidate_code && <WhatsAppMessage code={r.candidate_code} audience="employer" />}</td></tr>)}</tbody></table></div>}
        <div className="employer-pagination"><span>{t("Page ")}{activePage}{t(" of ")}{pages}</span><button className="btn ghost" disabled={activePage===1} onClick={()=>setCurrent(activePage-1)}><ChevronLeft size={16}/>{t("Previous")}</button><button className="btn ghost" disabled={activePage===pages} onClick={()=>setCurrent(activePage+1)}>{t("Next")}<ChevronRight size={16}/></button></div>
    </Panel>;
}

