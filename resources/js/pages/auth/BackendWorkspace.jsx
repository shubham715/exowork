import { ProfilePasswordPage } from '../../components/ProfilePassword.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    ArrowLeft,
    ChevronDown,
    KeyRound,
    UserRound,
    BriefcaseBusiness,
    Building2,
    Contact,
    LogOut,
    Mail,
    MessageCircle,
    Phone,
    PhoneCall,
    Save,
    Users,
} from 'lucide-react';
import BrandLogo from '../../components/BrandLogo.jsx';
import { LanguageSelector, useTranslation } from '../../i18n/LocaleProvider.jsx';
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

const icons = { jobs: BriefcaseBusiness, employers: Building2, candidates: Users };
const endpoint = (r) => '/backend-api/candidates/' + encodeURIComponent(r.candidate_code);
const place = (r) => [r.district, r.state].filter(Boolean).join(', ');
const profile = {
    current_location: 'Current location',
    preferred_locations: 'Preferred locations',
    relocation_preference: 'Relocation preference',
    qualification: 'Qualification',
    skills: 'Skills',
    experience_type: 'Experience',
    experience_details: 'Experience details',
    preferred_industry: 'Preferred industry',
    expected_monthly_salary: 'Expected monthly salary',
    availability: 'Availability',
    languages: 'Languages',
    training_status: 'Training status',
    training_partner: 'Training partner',
    training_center: 'Training center',
    batch_code: 'Batch code',
    age: 'Age',
    gender: 'Gender',
    call_consent: 'Call consent',
    whatsapp_consent: 'WhatsApp consent',
    email_consent: 'Email consent',
};

function ContactLinks({ row }) {
    const { t } = useTranslation();
    const digits = row.whatsapp?.replace(/\D/g, '');
    return (
        <div className="bm-contact">
            {digits && (
                <>
                    <a href={'tel:' + row.whatsapp}>
                        <Phone />
                        {t('Call')} {row.whatsapp}
                    </a>
                    <a
                        target="_blank"
                        rel="noreferrer"
                        href={'https://wa.me/' + (digits.length === 10 ? '91' : '') + digits}
                    >
                        <MessageCircle />
                        {t('WhatsApp')} {row.whatsapp}
                    </a>
                </>
            )}
            {row.alternate_mobile && (
                <a href={'tel:' + row.alternate_mobile}>
                    <Phone />
                    {t('Alternate')} {row.alternate_mobile}
                </a>
            )}
            {row.email ? (
                <a href={'mailto:' + row.email}>
                    <Mail />
                    {row.email}
                </a>
            ) : (
                <small>{t('No email provided')}</small>
            )}
        </div>
    );
}

function CandidateDialog({ row, close, saved, showDetails }) {
    const { t, intlLocale } = useTranslation();
    const [status, setStatus] = useState(''),
        [notes, setNotes] = useState(''),
        [busy, setBusy] = useState(false),
        [error, setError] = useState('');
    const detail = useListing(endpoint(row), {});
    function display(value) {
        if (typeof value === 'boolean') return value ? t('Yes') : t('No');
        if (typeof value === 'number') return new Intl.NumberFormat(intlLocale).format(value);
        return Array.isArray(value) ? value.join(', ') : value;
    }
    async function save(e) {
        e.preventDefault();
        if (busy) return;
        if (!status) return setError('Choose a call outcome.');
        if (status === 'other' && !notes.trim()) return setError('Describe the outcome.');
        setBusy(true);
        try {
            await axios.post(endpoint(row) + '/calls', { status, notes: notes.trim() });
            saved(status);
        } catch {
            setError('Could not save call outcome.');
            setBusy(false);
        }
    }
    return (
        <Dialog title={row.first_name + ' ' + row.last_name} close={close} busy={busy}>
            <div className="bm-stack">
                <div className="bm-summary">
                    <ContactLinks row={row} />
                    <div>
                        {row.candidate_code}
                        <small>{place(row)}</small>
                        <Outcome value={row.call_status} />
                    </div>
                </div>
                <details open={showDetails}>
                    <summary>{t('Candidate details')}</summary>
                    <Results result={detail}>
                        {({ candidate }) => (
                            <dl className="bm-fields">
                                {Object.entries(profile).map(([key, label]) => {
                                    const value = display(candidate[key]);
                                    return value != null && value !== '' ? (
                                        <div key={key}>
                                            <dt>{t(label)}</dt>
                                            <dd>{value}</dd>
                                        </div>
                                    ) : null;
                                })}
                            </dl>
                        )}
                    </Results>
                </details>
                <form className="bm-stack" onSubmit={save} noValidate>
                    <fieldset>
                        <legend>{t('Record call')}</legend>
                        <div className="bm-options">
                            {Object.entries(outcomes).map(([key, label]) => (
                                <label key={key}>
                                    <input
                                        type="radio"
                                        name="outcome"
                                        required
                                        checked={status === key}
                                        onChange={() => {
                                            setStatus(key);
                                            setError('');
                                        }}
                                    />
                                    {t(label)}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    {status === 'not_looking' && (
                        <p className="bm-warning">
                            {t('This candidate will be hidden from candidate listings.')}
                        </p>
                    )}
                    <label>
                        {status === 'other' ? t('Describe outcome (required)') : t('Notes')}
                        <textarea
                            rows={3}
                            required={status === 'other'}
                            maxLength={2000}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                        />
                    </label>
                    {error && <p role="alert">{t(error)}</p>}
                    <Action icon={Save} type="submit" disabled={busy}>
                        {busy ? t('Saving…') : t('Save call outcome')}
                    </Action>
                </form>
            </div>
        </Dialog>
    );
}

function Listing({ type }) {
    const { t, intlLocale } = useTranslation();
    const [search, setSearch] = useState(''),
        [outcome, setOutcome] = useState(''),
        [page, setPage] = useState(1),
        [dialog, setDialog] = useState(null),
        [version, refresh] = useState(0),
        [notice, setNotice] = useState('');
    const candidates = type === 'candidates',
        jobs = type === 'jobs';
    const result = useListing(
        '/backend-api/' + type,
        { search, page, outcome: outcome || undefined },
        version,
    );
    function saved(status) {
        setNotice(candidateName(dialog.row));
        setDialog(null);
        if (
            page > 1 &&
            result.data?.data.length === 1 &&
            (status === 'not_looking' || (outcome && outcome !== status))
        )
            setPage(page - 1);
        refresh((v) => v + 1);
    }
    function candidateName(r) {
        return r.first_name + ' ' + r.last_name;
    }
    function cells(r) {
        if (jobs)
            return [
                <details>
                    <summary>{r.title}</summary>
                    <p>{r.description}</p>
                    <p>{r.skills}</p>
                    <p>
                        {r.education} · {r.experience}
                    </p>
                </details>,
                r.industry,
                place(r),
                t(r.status),
                r.openings,
            ];
        if (!candidates)
            return [
                <>
                    <strong>{r.name}</strong>
                    <small>{r.legal_name}</small>
                </>,
                <>
                    {r.email}
                    <small>{r.phone}</small>
                </>,
                r.address,
                t(r.status),
            ];
        return [
            <>
                <strong>{candidateName(r)}</strong>
                <small>{r.candidate_code}</small>
                {place(r)}
            </>,
            <ContactLinks row={r} />,
            <>
                {r.qualification}
                <small>{r.skills}</small>
                {r.training_center}
            </>,
            <Outcome value={r.call_status} />,
            <div className="bm-actions">
                <Action icon={PhoneCall} onClick={() => setDialog({ row: r })}>
                    {t('Record call')}
                </Action>
                <Action
                    icon={Contact}
                    variant="secondary"
                    onClick={() => setDialog({ row: r, showDetails: true })}
                >
                    {t('View details')}
                </Action>
            </div>,
        ];
    }
    const columns = candidates
        ? ['Candidate', 'Contact', 'Profile', 'Last outcome', 'Action']
        : jobs
          ? ['Job', 'Industry', 'Location', 'Status', 'Openings']
          : ['Employer', 'Contact', 'Address', 'Status'];
    const hint = candidates
        ? t('Search by name, code, phone or email')
        : jobs
          ? t('Search by job, industry or district')
          : t('Search employers');
    return (
        <>
            <WorkspaceHeader
                title={t(permissions[type])}
                description={
                    candidates ? t('Call candidates and record the outcome after each attempt.') : null
                }
            />
            {dialog && <CandidateDialog {...dialog} close={() => setDialog(null)} saved={saved} />}
            {notice && <p role="status">{t('Call saved for {name}.', { name: notice })}</p>}
            <section className={'bm-panel bm-' + type}>
                <div className="bm-bar">
                    <input
                        type="search"
                        aria-label={hint}
                        placeholder={hint}
                        maxLength={255}
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                            setNotice('');
                        }}
                    />
                    {candidates && (
                        <select
                            aria-label={t('Last outcome')}
                            value={outcome}
                            onChange={(e) => {
                                setOutcome(e.target.value);
                                setPage(1);
                                setNotice('');
                            }}
                        >
                            <option value="">{t('All outcomes')}</option>
                            <option value="uncalled">{t('Not called')}</option>
                            {Object.entries(outcomes)
                                .filter(([key]) => key !== 'not_looking')
                                .map(([key, label]) => (
                                    <option key={key} value={key}>
                                        {t(label)}
                                    </option>
                                ))}
                        </select>
                    )}
                    {result.data && (
                        <strong>
                            {t('Records found: {count}', {
                                count: new Intl.NumberFormat(intlLocale).format(result.data.total),
                            })}
                        </strong>
                    )}
                </div>
                <Results result={result}>
                    {(rows) => (
                        <>
                            <Records columns={columns} rows={rows.data} render={cells} />
                            <Pager
                                rows={rows}
                                change={(next) => {
                                    setPage(next);
                                    window.scrollTo(0, 0);
                                }}
                            />
                        </>
                    )}
                </Results>
            </section>
        </>
    );
}

function BackendProfileMenu({ identity, logout }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const menu = useRef(null);
    const trigger = useRef(null);

    useEffect(() => {
        if (!open) return;
        const dismiss = event => {
            if (!menu.current?.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', dismiss);
        return () => document.removeEventListener('pointerdown', dismiss);
    }, [open]);

    return (
        <div className="profile-wrap bm-profile" ref={menu}
            onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
            }}
            onKeyDown={event => {
                if (event.key === 'Escape') {
                    setOpen(false);
                    trigger.current?.focus();
                }
            }}>
            <button className="profile-btn" type="button" ref={trigger}
                aria-expanded={open} onClick={() => setOpen(value => !value)}>
                <span><UserRound size={18} aria-hidden="true"/></span>
                <b>{identity?.name || t('Profile')}</b>
                <ChevronDown size={16} aria-hidden="true"/>
            </button>
            {open && <div className="profile-menu">
                {identity && <Link to="/backend/password" onClick={() => setOpen(false)}>
                    <KeyRound size={16}/>{t('Password')}
                </Link>}
                <button type="button" onClick={logout}><LogOut size={16}/>{t('Sign out')}</button>
            </div>}
        </div>
    );
}

export default function BackendWorkspace({ passwordPage = false }) {
    const { t } = useTranslation(),
        nav = useNavigate();
    const [identity, setIdentity] = useState(null),
        [type, setType] = useState(''),
        [error, setError] = useState('');
    useEffect(() => {
        axios
            .get('/backend-api/identity')
            .then(({ data }) => {
                setIdentity(data);
                setType(data.permissions.includes('candidates') ? 'candidates' : data.permissions[0]);
            })
            .catch((e) => {
                if (e.response?.status === 401) nav('/backend', { replace: true });
                else setError('Your backend account is disabled or unavailable.');
            });
    }, [nav]);
    async function logout() {
        try {
            const { data } = await axios.post('/auth/logout');
            const meta = document.querySelector('meta[name="csrf-token"]');
            if (meta) meta.content = data.csrf_token;
            nav('/backend', { replace: true });
        } catch {
            setError('Could not sign out. Please retry.');
        }
    }
    return (
        <div className="bm bm-shell admin-page">
            <div className="bm-bar bm-top">
                <BrandLogo />
                <LanguageSelector />
                <BackendProfileMenu identity={identity} logout={logout} />
            </div>
            <main>
                {passwordPage && <Action to="/backend/workspace" variant="secondary" icon={ArrowLeft}>
                    {t('Back to workspace')}
                </Action>}
                {passwordPage && identity && <ProfilePasswordPage />}
                {error && <p role="alert">{t(error)}</p>}
                {!identity && !error && <p>{t('Loading…')}</p>}
                {!passwordPage && identity?.permissions.length > 1 && (
                    <div className="bm-bar bm-tabs">
                        {identity.permissions.map((key) => (
                            <Action
                                key={key}
                                icon={icons[key]}
                                aria-pressed={type === key}
                                variant={type === key ? 'primary' : 'secondary'}
                                onClick={() => setType(key)}
                            >
                                {t(permissions[key])}
                            </Action>
                        ))}
                    </div>
                )}
                {!passwordPage && type && <Listing key={type} type={type} />}
            </main>
        </div>
    );
}
