export const poolStatuses = { shortlisted: 'Shortlisted', rejected: 'Rejected', interview_scheduled: 'Interview scheduled', interviewed: 'Interviewed', joined: 'Joined' };

export function filterPool(records, { job = '', query = '', status = '', month = '' }) {
    return records.filter(c => (!job || String(c.job_post_id) === job) && (!status || c.status === status)
        && (!month || c.status_month === month)
        && `${c.first_name} ${c.last_name} ${c.title} ${c.skills || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
}

export function poolCsv(rows) {
    const cell = value => {
        const text = String(value ?? '');
        return '"' + (/^[\s]*[=+@-]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"';
    };
    const values = [['Candidate ID', 'Candidate', 'Job ID', 'Job requirement', 'Status', 'Status date', 'Month', 'State', 'District', 'Education', 'Experience', 'Skills'],
        ...rows.map(c => [c.candidate_code, [c.first_name, c.last_name].filter(Boolean).join(' '), c.job_post_id, c.title, poolStatuses[c.status], c.status_date, c.status_month, c.state, c.district, c.qualification, c.experience_type, c.skills])];
    return '\ufeff' + values.map(row => row.map(cell).join(',')).join('\r\n');
}
