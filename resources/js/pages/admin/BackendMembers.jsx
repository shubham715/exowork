import React, { useState } from 'react';
import axios from 'axios';
import { BarChart3, LogIn, Pencil, Save, UserPlus, Users } from 'lucide-react';
import { useTranslation } from '../../i18n/LocaleProvider.jsx';
import { WorkspaceAction as Action, WorkspaceHeader } from '../../components/WorkspaceUI.jsx';
import {
    Dialog,
    Outcome,
    Pager,
    Records,
    Results,
    outcomes,
    permissions,
    useListing,
} from '../../components/BackendUI.jsx';

const url = '/admin-api/backend-members';
const sources = { admin: 'Admin added', public: 'Self registered', center: 'Training partner candidates' };
const empty = {
    name: '',
    email: '',
    status: 'active',
    permissions: ['candidates'],
    candidate_sources: Object.keys(sources),
};

function MemberForm({ member, close, saved }) {
    const { t } = useTranslation();
    const [form, setForm] = useState({ ...member, password: '' }),
        [busy, setBusy] = useState(false),
        [error, setError] = useState('');
    const candidates = form.permissions.includes('candidates');
    const field = (key) => ({
        value: form[key],
        onChange: (e) => setForm({ ...form, [key]: e.target.value }),
    });
    function choices(key, title, options) {
        return (
            <fieldset>
                <legend>{t(title)}</legend>
                <div className="bm-options">
                    {Object.entries(options).map(([value, label]) => {
                        const checked = form[key].includes(value);
                        return (
                            <label key={value}>
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                        setForm({
                                            ...form,
                                            [key]: checked
                                                ? form[key].filter((x) => x !== value)
                                                : [...form[key], value],
                                        })
                                    }
                                />
                                {t(label)}
                            </label>
                        );
                    })}
                </div>
            </fieldset>
        );
    }
    async function save(e) {
        e.preventDefault();
        if (busy) return;
        if (!form.name.trim()) return setError('Enter the member’s name.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
            return setError('Enter a valid email address.');
        if ((!member.id || form.password) && form.password.length < 10)
            return setError('Password must contain at least 10 characters.');
        if (!form.permissions.length) return setError('Choose at least one listing.');
        if (candidates && !form.candidate_sources.length)
            return setError('Choose at least one candidate source.');
        setBusy(true);
        try {
            const data = { ...form, candidate_sources: candidates ? form.candidate_sources : [] };
            if (member.id) await axios.put(url + '/' + member.id, data);
            else await axios.post(url, data);
            saved();
        } catch (e) {
            setError(
                e.response?.data?.errors?.email
                    ? 'Check the email address. It may already be in use.'
                    : 'Could not save member.',
            );
            setBusy(false);
        }
    }
    return (
        <Dialog title={member.id ? t('Edit member') : t('Add backend member')} close={close} busy={busy}>
            <form onSubmit={save} className="bm-stack" noValidate>
                <div className="bm-fields">
                    <label>
                        {t('Name')}
                        <input required maxLength={255} pattern=".*\S.*" {...field('name')} />
                    </label>
                    <label>
                        {t('Email')}
                        <input type="email" required maxLength={255} {...field('email')} />
                    </label>
                    <label>
                        {member.id ? t('New password') : t('Password')}
                        <input
                            type="password"
                            required={!member.id}
                            minLength={10}
                            maxLength={128}
                            autoComplete="new-password"
                            {...field('password')}
                        />
                        <small>
                            {member.id
                                ? t('Leave blank to keep the current password.')
                                : t('At least 10 characters')}
                        </small>
                    </label>
                    <label>
                        {t('Account status')}
                        <select {...field('status')}>
                            <option value="active">{t('Active')}</option>
                            <option value="inactive">{t('Disabled')}</option>
                        </select>
                    </label>
                </div>
                {choices('permissions', 'Listing permissions', permissions)}
                {candidates && choices('candidate_sources', 'Candidate sources', sources)}
                {error && <p role="alert">{t(error)}</p>}
                <Action type="submit" icon={Save} disabled={busy}>
                    {busy ? t('Saving…') : t('Save member')}
                </Action>
            </form>
        </Dialog>
    );
}

function Reports({ members }) {
    const { t, intlLocale } = useTranslation(),
        fmt = new Intl.NumberFormat(intlLocale);
    const [filters, setFilters] = useState({ from: '', to: '', user_id: '', page: 1 });
    const field = (key) => ({
        value: filters[key],
        onChange: (e) => setFilters({ ...filters, [key]: e.target.value, page: 1 }),
    });
    const invalid = filters.to && filters.from > filters.to;
    const result = useListing(invalid ? null : url + '/stats', filters);
    return (
        <section className="bm-panel">
            <div className="bm-bar">
                <label>
                    {t('Member')}
                    <select {...field('user_id')}>
                        <option value="">{t('All members')}</option>
                        {members.map((m) => (
                            <option key={m.id} value={m.user_id}>
                                {m.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    {t('From (IST)')}
                    <input type="date" {...field('from')} />
                </label>
                <label>
                    {t('To (IST)')}
                    <input type="date" {...field('to')} />
                </label>
            </div>
            {invalid ? (
                <p role="alert">{t('End date must be on or after the start date.')}</p>
            ) : (
                <Results result={result}>
                    {({ totals, statuses, history }) => (
                        <>
                            <Records
                                columns={['Member', 'Calls', 'Unique candidates', 'Outcomes']}
                                rows={members.filter(
                                    (m) => !filters.user_id || String(m.user_id) === filters.user_id,
                                )}
                                render={(m) => {
                                    const total = totals.find((r) => r.user_id === m.user_id);
                                    return [
                                        <strong>{m.name}</strong>,
                                        fmt.format(total?.calls || 0),
                                        fmt.format(total?.candidates || 0),
                                        statuses
                                            .filter((r) => r.user_id === m.user_id)
                                            .map((r) => (
                                                <div key={r.status}>
                                                    {t(outcomes[r.status])} · {fmt.format(r.total)}
                                                </div>
                                            )),
                                    ];
                                }}
                            />
                            <div className="bm-bar">
                                <h2>{t('Call history')}</h2>
                                <span>{t('Each saved outcome counts as one call.')}</span>
                            </div>
                            <Records
                                columns={['When (IST)', 'Member', 'Candidate', 'Outcome', 'Notes']}
                                rows={history.data}
                                render={(r) => [
                                    new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleString(
                                        intlLocale,
                                        { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' },
                                    ),
                                    r.name,
                                    <>
                                        {r.first_name} {r.last_name}
                                        <small>{r.candidate_code}</small>
                                    </>,
                                    <Outcome value={r.status} />,
                                    r.notes || '—',
                                ]}
                            />
                            <Pager rows={history} change={(page) => setFilters({ ...filters, page })} />
                        </>
                    )}
                </Results>
            )}
        </section>
    );
}

export default function BackendMembers() {
    const { t } = useTranslation();
    const [form, setForm] = useState(null),
        [reports, setReports] = useState(false),
        [search, setSearch] = useState(''),
        [version, refresh] = useState(0);
    const result = useListing(url, {}, version);
    return (
        <div className="bm">
            <WorkspaceHeader
                title={t('Backend Members')}
                description={t('Manage sign-in access, candidate sources and call activity.')}
            >
                <a className="btn ghost" href="/backend" target="_blank" rel="noreferrer">
                    <LogIn />
                    {t('Member sign in')}
                </a>
                <Action icon={UserPlus} onClick={() => setForm(empty)}>
                    {t('Add backend member')}
                </Action>
            </WorkspaceHeader>
            {form && (
                <MemberForm
                    member={form}
                    close={() => setForm(null)}
                    saved={() => {
                        setForm(null);
                        refresh(version + 1);
                        setReports(false);
                        setSearch('');
                    }}
                />
            )}
            <div className="bm-bar bm-tabs">
                <Action
                    icon={Users}
                    aria-pressed={!reports}
                    variant={reports ? 'secondary' : 'primary'}
                    onClick={() => setReports(false)}
                >
                    {t('Members')}
                </Action>
                <Action
                    icon={BarChart3}
                    aria-pressed={reports}
                    variant={reports ? 'primary' : 'secondary'}
                    onClick={() => setReports(true)}
                >
                    {t('Call statistics')}
                </Action>
            </div>
            {version > 0 && <p role="status">{t('Member saved.')}</p>}
            <Results result={result}>
                {({ members }) =>
                    reports ? (
                        <Reports members={members} />
                    ) : (
                        <section className="bm-panel">
                            <div className="bm-bar">
                                <input
                                    type="search"
                                    aria-label={t('Search members')}
                                    placeholder={t('Search by name or email')}
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                            <Records
                                columns={['Member', 'Status', 'Permissions', 'Candidate sources', 'Action']}
                                rows={members.filter((m) =>
                                    (m.name + ' ' + m.email)
                                        .toLowerCase()
                                        .includes(search.trim().toLowerCase()),
                                )}
                                render={(m) => [
                                    <>
                                        <strong>{m.name}</strong>
                                        <small>{m.email}</small>
                                    </>,
                                    <span className={'status ' + m.status}>
                                        {m.status === 'active' ? t('Active') : t('Disabled')}
                                    </span>,
                                    m.permissions.map((k) => t(permissions[k])).join(' · '),
                                    m.permissions.includes('candidates')
                                        ? m.candidate_sources.map((k) => t(sources[k])).join(' · ')
                                        : '—',
                                    <Action variant="secondary" icon={Pencil} onClick={() => setForm(m)}>
                                        {t('Edit')}
                                    </Action>,
                                ]}
                            />
                        </section>
                    )
                }
            </Results>
        </div>
    );
}
