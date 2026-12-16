import React, {useEffect, useRef, useState} from 'react';
import axios from 'axios';
import {ArrowLeft} from 'lucide-react';
import {Link, Navigate, useParams, useSearchParams} from 'react-router-dom';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {PUBLIC_LOGIN_ROLES} from '../../features/auth/authConfig.js';
import {carryCandidateJobDestination} from '../../features/auth/candidateJobDestination.mjs';
import AccountCodeForm, {accountCodeError} from '../../features/auth/components/AccountCodeForm.jsx';
import AuthLayout from '../../features/auth/components/AuthLayout.jsx';

export default function AccountPassword() {
    const {role} = useParams();
    if (!PUBLIC_LOGIN_ROLES.some(item => item.id === role)) return <Navigate to="/login" replace />;
    return <PasswordRecovery key={role} role={role} />;
}

function PasswordRecovery({role}) {
    const {t} = useTranslation();
    const [searchParams] = useSearchParams();
    const [channel, setChannel] = useState('email');
    const [token, setToken] = useState('');
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [expired, setExpired] = useState(false);
    const [done, setDone] = useState(false);
    const passwordInput = useRef(null);
    const doneTitle = useRef(null);
    const loginUrl = carryCandidateJobDestination(`/login?role=${role}&method=password`, searchParams);

    useEffect(() => {
        if (token) passwordInput.current?.focus();
        if (done) doneTitle.current?.focus();
    }, [token, done]);

    async function save(event) {
        event.preventDefault();
        if (busy || expired) return;
        setError('');
        if (Array.from(password).length < 8) {
            setError('Choose a password with at least 8 characters.');
            return;
        }
        if (password !== confirmation) {
            setError('The passwords don’t match.');
            return;
        }
        setBusy(true);
        try {
            await axios.post('/auth/account-code/reset', {reset_token: token, password, password_confirmation: confirmation});
            setPassword('');
            setConfirmation('');
            setDone(true);
        } catch (err) {
            setError(accountCodeError(err, 'Couldn’t save your password. Try again.'));
            setExpired(err.response?.data?.code === 'reset_expired');
        } finally {
            setBusy(false);
        }
    }

    return <AuthLayout>
        <section className="login-form public-login-method">
            {done ? <>
                <h2 tabIndex={-1} ref={doneTitle}>{t('Password changed')}</h2>
                <p>{t('Log in with your new password.')}</p>
                <Link className="btn primary block" to={loginUrl}>{t('Log in')}</Link>
            </> : <>
                <Link className="login-back" to={loginUrl}><ArrowLeft />{t('Back to login')}</Link>
                <h2>{t(token ? 'Choose a new password' : 'Reset your password')}</h2>
                {token ? <form className="account-code-form" onSubmit={save} noValidate aria-busy={busy}>
                    <p>{t('Choose a password with at least 8 characters.')}</p>
                    <label>{t('New password')}
                        <input ref={passwordInput} type="password" autoComplete="new-password" value={password}
                            onChange={event => setPassword(event.target.value)} />
                    </label>
                    <label>{t('Confirm password')}
                        <input type="password" autoComplete="new-password" value={confirmation}
                            onChange={event => setConfirmation(event.target.value)} />
                    </label>
                    {error && <p className="auth-notice error" role="alert">{t(error)}</p>}
                    {expired ? <button className="btn primary block" type="button" onClick={() => {
                        setToken(''); setError(''); setExpired(false); setPassword(''); setConfirmation('');
                    }}>{t('Get a new code')}</button> :
                        <button className="btn primary block" type="submit" disabled={busy}>
                            {t(busy ? 'Please wait…' : 'Save password')}
                        </button>}
                </form> : <>
                    <p>{t('Where should we send your code?')}</p>
                    <div className="auth-methods" role="group" aria-label={t('Send code by')}>
                        {[['email', 'Email'], ['whatsapp', 'WhatsApp']].map(([id, label]) =>
                            <button key={id} type="button" className="btn ghost" aria-pressed={channel === id}
                                onClick={() => setChannel(id)}>{t(label)}</button>)}
                    </div>
                    <AccountCodeForm key={channel} role={role} channel={channel} purpose="reset" onVerified={data => setToken(data.reset_token)} />
                </>}
            </>}
        </section>
    </AuthLayout>;
}
