import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { PageHead } from '../../components/UI.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import PublicHeader from '../../features/public-site/components/PublicHeader.jsx';
import PublicFooter from '../../features/public-site/components/PublicFooter.jsx';
import JobApplicationDialog, { JobDetails } from '../candidate/JobApplicationDialog.jsx';
import './landing-reference.css';
import './shared-job.css';

export default function SharedJob() {
    const { id } = useParams();
    return <SharedJobPage key={id} id={id}/>;
}

function SharedJobPage({ id }) {
    const {t} = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [startAfterLogin] = useState(()=>new URLSearchParams(location.search).get('apply') === '1');
    const [applying, setApplying] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(()=>/^\d+$/.test(id) ? null : 'unavailable');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!/^\d+$/.test(id)) return;
        const controller = new AbortController();
        axios.get(`/public-api/jobs/${encodeURIComponent(id)}`, { signal: controller.signal })
            .then(({ data }) => {
                setResult(data);
                if (startAfterLogin && data.viewer === 'candidate' && !data.job.applied) setApplying(true);
            })
            .catch(failure => {
                if (!axios.isCancel(failure)) setError(failure.response?.status === 404 ? 'unavailable' : 'failed');
            });
        return () => controller.abort();
    }, [id, attempt, startAfterLogin]);

    const job = result?.job;
    const candidateLogin = job && `/login?role=candidate&next=${encodeURIComponent(`/jobs/${job.id}?apply=1`)}`;
    const closeApplication = () => {
        setApplying(false);
        if (location.search) navigate(location.pathname, { replace: true });
    };
    const apply = () => {
        if (result.viewer === 'guest') {
            navigate(candidateLogin);
        } else if (result.viewer === 'candidate') {
            setApplying(true);
        }
    };
    const title = job?.title || (error === 'unavailable' ? 'Job no longer available' : 'Job details');

    return <div className="ex-home shared-job">
        <PublicHeader candidateLogin={candidateLogin}/>
        <main className="shared-job-main">
            <nav className="shared-job-breadcrumb" aria-label={t("Breadcrumb")}>
                <Link to="/jobs">{t("Find jobs")}</Link><ChevronRight size={14}/><span aria-current="page">{t("Job details")}</span>
            </nav>
            <article className="shared-job-card">
                {(!job && !error) ? <LoadingSkeleton label={t("Loading job details…")}/> : <PageHead kicker="" title={title}/>}
                {job && <JobDetails job={job} disabled={result.viewer === 'other'} onApply={apply}/>}
                {error === 'failed' && <div role="alert">
                    <p>{t("Could not load this job.")}</p>
                    <button className="btn ghost" onClick={()=>{setError(null);setAttempt(value=>value+1);}}>{t("Try again")}</button>
                </div>}
                {error === 'unavailable' && <Link className="btn ghost" to="/jobs">{t("Browse jobs")}</Link>}
            </article>
        </main>
        <PublicFooter/>
        {applying && result?.viewer === 'candidate' &&
            <JobApplicationDialog job={job} profileResume={result.profile_resume} startWithApplication
                onClose={closeApplication} onApplied={()=>setResult(value=>({...value,job:{...value.job,applied:true}}))}/>}
    </div>;
}
