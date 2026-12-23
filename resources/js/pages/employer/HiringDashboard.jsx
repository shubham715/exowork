import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, BarChart3, BriefcaseBusiness, CalendarDays, CircleCheck, CircleX, Clock3, FileText, Pencil, Radio, TriangleAlert, UsersRound, UserCheck} from 'lucide-react';
import {Panel, Status} from '../../components/UI.jsx';
import {WorkspaceAction, WorkspaceStats} from '../../components/WorkspaceUI.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {parseTimestamp, upcomingInterviews} from './employer-workflow-utils.mjs';
import JobStats from './JobStats.jsx';
import './hiring-dashboard.css';

function VerificationRoadmap({employer}) {
    const {t} = useTranslation();
    const approved = employer.status === 'verified';
    const rejected = employer.status === 'rejected';
    const complete = ['name','legal_name','industry','description','address','state','district','pincode']
        .every(key => employer[key]?.toString().trim());
    const steps = [
        [t('Account created'), CircleCheck, 'done'],
        [complete ? t('Profile complete') : t('Profile incomplete'), complete ? CircleCheck : TriangleAlert, complete ? 'done' : 'waiting'],
        approved ? [t('Company verified'), CircleCheck, 'done'] :
            rejected ? [t('Changes requested'), CircleX, 'failed'] : [t('Pending company verification'), Clock3, 'waiting'],
    ];
    return <section className="hiring-roadmap" aria-label={t('Company verification')}>
        <ol>{steps.map(([label, Icon, tone]) => <li key={label} className={tone}>
            <Icon size={22} aria-hidden="true"/>{label}
        </li>)}</ol>
        {(!approved || !complete) && <div className="hiring-notice" data-rejected={rejected}>
            <div>
                {rejected ? t('Update your company details and save them for review.') :
                    approved ? t('Complete your company profile.') : !complete ? t('Complete your company profile for verification.') : t('You can save drafts while you wait for approval.')}
                {!approved && <> {t('Publishing requires approval.')}</>}
                {rejected && employer.review_remarks && <p>{employer.review_remarks}</p>}
            </div>
            <WorkspaceAction variant="secondary" to="/employer/onboarding" endIcon={ArrowRight}>
                {rejected ? t('Review changes') : complete ? t('View profile') : t('Complete profile')}
            </WorkspaceAction>
        </div>}
    </section>;
}

export default function HiringDashboard({data}) {
    const {t, intlLocale} = useTranslation();
    const {jobs, summary, employer} = data;
    const [stats, setStats] = useState(null);
    const number = new Intl.NumberFormat(intlLocale).format;
    const schedule = new Intl.DateTimeFormat(intlLocale, {timeZone:'Asia/Kolkata', day:'numeric', month:'short', hour:'numeric', minute:'2-digit'});
    const upcoming = upcomingInterviews(data.interviews);
    const posted = jobs.filter(job => job.status !== 'draft');
    const live = posted.filter(job => ['active','published'].includes(job.status));
    const awaiting = data.placements.filter(row => !row.joined_on && ['selected','joining_pending'].includes(row.status));
    const links = [
        [FileText, t('Drafts'), summary.draft_jobs, 'jobs?status=draft'],
        [UsersRound, t('Candidate pool'), summary.candidates, 'talent'],
        [CalendarDays, t('Scheduled interviews'), summary.interviews, 'interviews'],
        [Clock3, t('Awaiting joining'), awaiting.length, 'joining'],
        [UserCheck, t('Joined'), summary.joined, 'joining'],
    ];
    return <div className="hiring-dashboard">
        <VerificationRoadmap employer={employer}/>
        <WorkspaceStats items={[
            {icon:BriefcaseBusiness, label:t('Posted jobs'), value:number(posted.length)},
            {icon:Radio, label:t('Active jobs'), value:number(live.length)},
            {icon:UsersRound, label:t('Active openings'), value:number(live.reduce((n,j)=>n+Number(j.openings || 0),0))},
            {icon:FileText, label:t('Applications'), value:number(posted.reduce((n,j)=>n+Number(j.applications_count || 0),0))},
        ]}/>
        <div className="hiring-columns">
            <Panel title={t('Recent jobs')} action={<Link className="text-link" to="/employer/jobs">{t('Manage jobs')} →</Link>}>
                {jobs.length ? jobs.slice(0,5).map(job => {
                    const draft = job.status === 'draft';
                    const status = job.status === 'published' ? 'active' : job.status;
                    return <article className="hiring-row" key={job.id}>
                        <div>
                            <div className="hiring-role"><Link to={`/employer/jobs/${job.id}/edit`}>{job.title}</Link>
                                <Status tone={status}>{status.charAt(0).toUpperCase()+status.slice(1)}</Status>
                            </div>
                            <dl>{[[t('Openings'), job.openings], [t('Applications'), job.applications_count], [t('Impressions'),job.views_count], [t('Clicks'),job.clicks_count]]
                                .slice(0,draft ? 1 : 4).map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{number(value ?? 0)}</dd></div>)}</dl>
                        </div>
                        {draft ? <WorkspaceAction variant="secondary" icon={Pencil} to={`/employer/jobs/${job.id}/edit`}>{t('Continue draft')}</WorkspaceAction> :
                            <WorkspaceAction variant="secondary" icon={BarChart3} onClick={()=>setStats(job)}>{t('View stats')}</WorkspaceAction>}
                    </article>;
                }) : <div className="hiring-empty">
                    <BriefcaseBusiness size={32}/>
                    <h3>{t('Your first hire starts with a job post')}</h3>
                    <p>{t('Start with a role template or write your own job description.')}</p>
                    <WorkspaceAction to="/employer/jobs/new" endIcon={ArrowRight}>{t('Post your first job')}</WorkspaceAction>
                </div>}
            </Panel>
            <div className="hiring-side">
                <Panel title={t('Hiring activity')}>
                    {links.map(([Icon,label,value,path]) => <Link className="hiring-link" key={path+label} to={'/employer/'+path}>
                        <Icon size={17}/>{label}<b>{number(value)}</b><ArrowRight size={15}/>
                    </Link>)}
                </Panel>
                <Panel title={t('Next interviews')} action={<Link className="text-link" to="/employer/interviews">{t('View all')} →</Link>}>
                    {upcoming.length ? upcoming.slice(0,3).map(row => <div key={row.id} className="hiring-slot">
                        <b>{row.first_name} {row.last_name}</b><p>{row.title}</p>
                        <time>{schedule.format(parseTimestamp(row.scheduled_at))} IST · {row.mode || t('Mode pending')}</time>
                        <Status tone={row.status}>{row.status}</Status>
                    </div>) : <p className="hiring-none"><CalendarDays size={18}/>{t('No interviews scheduled')}</p>}
                </Panel>
            </div>
        </div>
        {stats && <JobStats job={stats} onClose={()=>setStats(null)}/>}
    </div>;
}
