import React, { useState } from 'react';
import axios from 'axios';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Bookmark, BriefcaseBusiness, GraduationCap, MapPin, CalendarCheck, UsersRound } from 'lucide-react';
import './posted-jobs.css';
import './candidate-browse.css';
import { filterPool, poolCsv, poolStatuses } from './candidate-pool-utils.mjs';

export default function CandidatePool({ data }) {
    const location = useLocation();
    const { jobId } = useParams();
    const legacyJob = new URLSearchParams(location.search).get('job');
    const job = data.jobs.find(j => String(j.id) === jobId);
    if (!jobId && legacyJob) return <Navigate replace to={`/employer/talent/${encodeURIComponent(legacyJob)}`}/>;
    if (jobId && !job) return <div className="employer-empty"><h2>Job not found</h2><p>Select an available job to view its candidates.</p><Link className="btn ghost" to="/employer/talent">Select a job</Link></div>;
    return job ? <JobCandidatePool key={job.id} data={data} selectedJob={job}/> : <PoolJobSelection data={data}/>;
}

function PoolJobSelection({ data }) {
    const [query, setQuery] = useState('');
    const jobs = data.jobs.filter(j => `${j.title} ${j.id} ${j.district || ''} ${j.state || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
    return <div className="posted-jobs candidate-browse pool-job-selection">
        <header className="browse-heading"><h1>Candidate pool</h1></header>
        <p>Select a job to review its candidates, filter hiring statuses and export results.</p>
        <div className="employer-list-filters"><label>Search jobs<input placeholder="Job title, ID or location" value={query} onChange={e => setQuery(e.target.value)}/></label></div>
        {!jobs.length && <div className="posted-empty"><BriefcaseBusiness size={30}/><h3>{data.jobs.length ? 'No jobs match your search' : 'No job requirements yet'}</h3><Link className="btn ghost" to="/employer/jobs">View job requirements</Link></div>}
        <div className="posted-card-list">{jobs.map(job => {
            const candidates = (data.candidate_pool ?? []).filter(c => String(c.job_post_id) === String(job.id));
            return <article className="posted-job-card" key={job.id}>
                <header><span className="posted-job-icon"><BriefcaseBusiness size={21}/></span><div className="posted-job-identity"><h2>{job.title}</h2><p>{[job.district, job.state].filter(Boolean).join(', ') || 'Location not provided'} · Job #{job.id}</p></div></header>
                <div className="posted-job-numbers"><div><strong>{candidates.length}</strong><span>Candidates</span></div>{Object.entries(poolStatuses).map(([status, label]) => <div key={status}><strong>{candidates.filter(c => c.status === status).length}</strong><span>{label}</span></div>)}</div>
                <footer><span>Select this job to proceed</span><Link className="btn primary" to={`/employer/talent/${job.id}`}>View candidates</Link></footer>
            </article>;
        })}</div>
    </div>;
}

function JobCandidatePool({ data, selectedJob }) {
    const navigate = useNavigate();
    const [restoring, setRestoring] = useState(null);
    const [error, setError] = useState('');
    async function reviewAgain(candidate) {
        if (restoring !== null) return;
        setRestoring(candidate.candidate_id);
        setError('');
        try {
            await axios.post(`/employer-api/jobs/${candidate.job_post_id}/candidates/${candidate.candidate_id}/restore`, {}, {
                headers: { 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content },
            });
            navigate(`/employer/jobs/${candidate.job_post_id}/candidates`);
        } catch (e) {
            setError(e.response?.data?.message || 'Could not restore this candidate. Please try again.');
        } finally { setRestoring(null); }
    }
    const job = String(selectedJob.id);
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState('');
    const [month, setMonth] = useState('');
    const records = (data.candidate_pool ?? []).filter(c => String(c.job_post_id) === job);
    const rows = filterPool(records, { job, query, status, month });
    const exportCsv = () => {
        const url = URL.createObjectURL(new Blob([poolCsv(rows)], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url; link.download = `exowork-job-${job}-candidates.csv`;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const pages = Math.max(1, Math.ceil(rows.length / 20));
    const current = Math.min(page, pages);
    return <div className="employer-candidate-review candidate-browse">
        <Link className="candidate-back" to="/employer/talent">← Select another job</Link>
        <header className="browse-heading"><h1>Candidate pool</h1><button className="btn ghost" disabled={!rows.length} onClick={exportCsv}>Export CSV ({rows.length})</button></header>
        <section className="browse-job" aria-label="Selected job"><BriefcaseBusiness size={20}/><div><h2>{selectedJob.title} · #{selectedJob.id}</h2><p>{[selectedJob.district, selectedJob.state].filter(Boolean).join(', ')}</p></div><Link className="btn ghost" to="/employer/talent">Change job</Link></section>
        <p>Review this job’s candidates. Export includes all filtered results across pages.</p>
        {error && <p role="alert">{error}</p>}
        <div className="employer-list-filters">
            <label>Search candidates<input placeholder="Name, skill or job" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }}/></label>
            <label>Status<select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{Object.entries(poolStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Month<input type="month" value={month} onChange={e => { setMonth(e.target.value); setPage(1); }}/></label>
        </div>
        <p>Month filters by the displayed status date: shortlist or rejection date, scheduled interview date, interview completion date, or joining date (IST).</p>
        <p role="status">{rows.length} candidate-job {rows.length === 1 ? 'record' : 'records'} <button className="btn ghost" onClick={() => { setQuery(''); setStatus(''); setMonth(''); setPage(1); }}>Clear filters</button></p>
        {!rows.length && <div className="posted-empty"><UsersRound size={30}/><h3>{records.length ? 'No candidates match your filters' : 'No candidates yet'}</h3><p>{records.length ? 'Try another job, status, month or search.' : 'Shortlist candidates from a job requirement to see them here.'}</p><Link className="btn ghost" to="/employer/jobs">View job requirements</Link></div>}
        <div className="candidate-review-list">{rows.slice((current - 1) * 20, current * 20).map(c => {
            const name = [c.first_name, c.last_name].filter(Boolean).join(' ');
            const facts = [['Education', c.qualification, GraduationCap], ['Training course', c.training_course, GraduationCap], ['Experience', c.experience_type, BriefcaseBusiness], ['Availability', c.availability, CalendarCheck]].filter(([, value]) => value);
            const skills = [...new Set((c.skills || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean))];
            return <article className={`candidate-review-card browse-card ${c.status === 'shortlisted' ? 'browse-shortlisted' : ''}`} key={`${c.job_post_id}-${c.candidate_id}`}>
                <header><span className="candidate-review-avatar">{[c.first_name, c.last_name].filter(Boolean).map(n => n[0]).join('')}</span><div><h3>{name}</h3><p><MapPin size={13}/>{[c.district, c.state].filter(Boolean).join(', ') || 'Location not provided'}</p></div><span className="candidate-eligible-badge"><Bookmark size={13}/>{poolStatuses[c.status]}</span></header>
                <div className="browse-card-body">
                    <p><BriefcaseBusiness size={15}/> <strong>Job requirement: {c.title} · #{c.job_post_id}</strong></p>
                    {c.status_date && <p>{poolStatuses[c.status]}: {c.status_date.slice(0, 10)}</p>}
                    <dl className="browse-facts">{facts.map(([label, value, Icon]) => <div key={label}><Icon size={16}/><div><dt>{label}</dt><dd>{value}</dd></div></div>)}</dl>
                    {!!skills.length && <div className="browse-skills"><span>Skills</span>{skills.map(skill => <span key={skill}>{skill}</span>)}</div>}
                </div>
                <footer className="browse-actions"><span>{c.unlocked_at ? 'Profile unlocked' : 'Profile locked'}</span>{c.status === 'rejected' && c.can_review_again
                    ? <button className="btn primary" disabled={restoring !== null} onClick={() => reviewAgain(c)}>{restoring === c.candidate_id ? 'Restoring…' : 'Review again'}</button>
                    : <Link className="btn ghost" to={`/employer/jobs/${c.job_post_id}/candidates`}>View job candidates</Link>}</footer>
            </article>;
        })}</div>
        {pages > 1 && <div className="employer-pagination"><span>Page {current} of {pages}</span><button className="btn ghost" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button><button className="btn ghost" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button></div>}
    </div>;
}
