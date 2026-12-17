import React, {useEffect, useRef, useState} from 'react';
import axios from 'axios';
import {ArrowLeft, Eye, EyeOff, KeyRound, LockKeyhole, Mail} from 'lucide-react';
import {Link, Navigate, useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {PUBLIC_LOGIN_ROLES} from '../../features/auth/authConfig.js';
import {carryCandidateJobDestination} from '../../features/auth/candidateJobDestination.mjs';
import AccountCodeForm, {accountCodeError} from '../../features/auth/components/AccountCodeForm.jsx';
import AuthLayout from '../../features/auth/components/AuthLayout.jsx';
import {WhatsAppIcon} from '../../features/auth/components/PhoneVerification.jsx';

export default function AccountPassword() {
    const {role} = useParams();
    if (!PUBLIC_LOGIN_ROLES.some(item => item.id === role)) return <Navigate to="/login" replace />;
    return <PasswordRecovery key={role} role={role} />;
}

function PasswordRecovery({role}) {
    const {t} = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [channel, setChannel] = useState('email');
    const [token, setToken] = useState('');
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [expired, setExpired] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const passwordInput = useRef(null);
    const confirmationInput = useRef(null);
    const loginUrl = carryCandidateJobDestination(`/login?role=${role}&method=password`, searchParams);

    useEffect(() => {
        if (token) passwordInput.current?.focus();
    }, [token]);

    async function save(event) {
        event.preventDefault();
        if (busy || expired) return;
        setError('');
        if (Array.from(password).length < 8) {
            setError('Choose a password with at least 8 characters.');
            passwordInput.current?.focus();
            return;
        }
        if (password !== confirmation) {
            setError('The passwords don’t match.');
            confirmationInput.current?.focus();
            return;
        }
        setBusy(true);
        try {
            await axios.post('/auth/account-code/reset', {reset_token: token, password, password_confirmation: confirmation});
            navigate(loginUrl, {replace: true, state: {passwordChanged: true}});
        } catch (err) {
            setError(accountCodeError(err, 'Couldn’t save your password. Try again.'));
            setExpired(err.response?.data?.code === 'reset_expired');
        } finally {
            setBusy(false);
        }
    }

    return <AuthLayout>
        <section className="login-form public-login-method">
                <Link className="login-back" to={loginUrl}><ArrowLeft />{t('Back to login')}</Link>
                <div className="auth-step-heading"><span className="auth-step-icon"><LockKeyhole aria-hidden="true" /></span>
                    <h2>{t(token ? 'Choose a new password' : 'Reset your password')}</h2>
                </div>
                {token ? <form className="account-code-form" onSubmit={save} noValidate aria-busy={busy}>
                    <p>{t('Choose a password with at least 8 characters.')}</p>
                    <label htmlFor="reset-password">{t('New password')}</label>
                    <div className="password">
                        <input id="reset-password" ref={passwordInput} type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password}
                            onChange={event => {setPassword(event.target.value); if (!expired) setError('');}} />
                        <button type="button" aria-label={t(showPassword ? 'Hide password' : 'Show password')} onClick={() => setShowPassword(value => !value)}>
                            {showPassword ? <EyeOff /> : <Eye />}
                        </button>
                    </div>
                    <label htmlFor="reset-password-confirmation">{t('Confirm new password')}</label>
                    <input id="reset-password-confirmation" ref={confirmationInput} type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmation}
                        onChange={event => {setConfirmation(event.target.value); if (!expired) setError('');}} />
                    {error && <p className="auth-notice error" role="alert">{t(error)}</p>}
                    {expired ? <button className="btn primary block" type="button" onClick={() => {
                        setToken(''); setError(''); setExpired(false); setPassword(''); setConfirmation('');
                    }}>{t('Get a new code')}</button> :
                        <button className="btn primary block" type="submit" disabled={busy}>
                            <KeyRound size={18} aria-hidden="true" />{t(busy ? 'Please wait…' : 'Save password')}
                        </button>}
                </form> : <>
                    <p>{t('Where should we send your code?')}</p>
                    <div className="auth-methods" role="group" aria-label={t('Send code by')}>
                        {[['email', 'Email'], ['whatsapp', 'WhatsApp']].map(([id, label]) =>
                            <button key={id} type="button" className="btn ghost" aria-pressed={channel === id}
                                onClick={() => setChannel(id)}>{id === 'email' ? <Mail size={18} aria-hidden="true" /> : <WhatsAppIcon size={18} />}{t(label)}</button>)}
                    </div>
                    <AccountCodeForm key={channel} role={role} channel={channel} purpose="reset" onVerified={data => setToken(data.reset_token)} />
                </>}
        </section>
    </AuthLayout>;
}
