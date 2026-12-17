import React, {useEffect, useRef, useState} from 'react';
import axios from 'axios';
import {ArrowRight, Inbox, Mail, RotateCw, ShieldCheck} from 'lucide-react';
import {useTranslation} from '../../../i18n/LocaleProvider.jsx';
import {WhatsAppIcon} from './PhoneVerification.jsx';

const CODE_ERRORS = {
    email_unavailable: 'Email codes are unavailable right now. Try again later.',
    wrong_code: 'That code didn’t work. Check it and try again.',
    code_expired: 'This code is no longer valid. Ask for a new one.',
    reset_expired: 'Your reset session has expired. Ask for a new code.',
};

export function accountCodeError(error, fallback) {
    const status = error.response?.status;
    if (!status) return 'Unable to connect. Check your internet connection and try again.';
    if (status === 429) return 'Please wait a moment and try again.';
    if (status === 419) return 'Your session has expired. Refresh the page and try again.';
    const code = error.response.data?.code;
    if (Object.hasOwn(CODE_ERRORS, code)) return CODE_ERRORS[code];
    return status === 422 ? error.response.data?.message || fallback : fallback;
}

export default function AccountCodeForm({role, channel, purpose, onVerified}) {
    const {t} = useTranslation();
    const [contact, setContact] = useState('');
    const [challenge, setChallenge] = useState('');
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [fixed, setFixed] = useState(false);
    const [wait, setWait] = useState(0);
    const [expired, setExpired] = useState(false);
    const input = useRef(null);
    const request = useRef(null);
    const isEmail = channel === 'email';

    useEffect(() => {
        if (!wait) return;
        const timer = setTimeout(() => setWait(wait - 1), 1000);
        return () => clearTimeout(timer);
    }, [wait]);

    useEffect(() => {
        input.current?.focus();
    }, [challenge]);

    useEffect(() => {
        const controller = new AbortController();
        request.current = controller;
        return () => controller.abort();
    }, []);

    async function send() {
        const value = contact.trim();
        if (isEmail ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) : !/^[6-9][0-9]{9}$/.test(value)) {
            setError(isEmail ? 'Enter a valid email address.' : 'Enter a valid 10-digit mobile number.');
            input.current?.focus();
            return;
        }
        setBusy(true);
        setError('');
        const {signal} = request.current;
        try {
            const {data} = await axios.post('/auth/account-code/send', {
                role, purpose, channel, [isEmail ? 'email' : 'phone']: value,
            }, {signal});
            setContact(value);
            setChallenge(data.challenge_id);
            setCode('');
            setExpired(false);
            setFixed(data.fixed_test_code);
            setWait(data.retry_after);
        } catch (err) {
            if (signal.aborted) return;
            setError(accountCodeError(err, 'Couldn’t send a code. Try again.'));
            if (err.response?.status === 429) setWait(Number(err.response.headers?.['retry-after']) || 60);
        } finally {
            if (!signal.aborted) setBusy(false);
        }
    }

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        if (!challenge) {
            if (!wait) await send();
            return;
        }
        if (code.length !== 6 || expired) return;

        setBusy(true);
        setError('');
        const {signal} = request.current;
        try {
            const {data} = await axios.post('/auth/account-code/verify', {purpose, challenge_id: challenge, code}, {signal});
            if (!signal.aborted) onVerified(data);
        } catch (err) {
            if (signal.aborted) return;
            setError(accountCodeError(err, 'Couldn’t check the code. Try again.'));
            setExpired(err.response?.data?.code === 'code_expired');
            input.current?.select();
        } finally {
            if (!signal.aborted) setBusy(false);
        }
    }

    return <form className="account-code-form" onSubmit={submit} noValidate aria-busy={busy}>
        {challenge ? <>
            <div className="auth-result" id="account-code-notice" role="status">
                <span className="auth-result-icon">{isEmail ? <Inbox aria-hidden="true" /> : <WhatsAppIcon />}</span>
                <div>
                    <strong>{t(fixed ? 'Verification code' : isEmail ? 'Check your email' : 'Check your WhatsApp')}</strong>
                    <p>{fixed ? t('Enter test code 123456. No WhatsApp message was sent.') : isEmail
                        ? t('If {contact} is on your account, check your inbox and spam folder for a 6-digit code.', {contact})
                        : t('If +91 {contact} is on your account, check WhatsApp for a 6-digit code.', {contact})}</p>
                </div>
            </div>
            <label>{t('Verification code')}
                <input className="auth-code-input" key="code" ref={input} value={code} inputMode="numeric" autoComplete="one-time-code"
                    aria-describedby={error ? 'account-code-error' : 'account-code-notice'} aria-invalid={Boolean(error)}
                    onChange={event => {setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setError('');}} />
            </label>
        </> : <label>{t(isEmail ? 'Registered email address' : 'WhatsApp mobile number')}
            {isEmail ? <input key="email" ref={input} type="email" autoComplete="email" maxLength={255} value={contact}
                aria-describedby={error ? 'account-code-error' : undefined} aria-invalid={Boolean(error)}
                onChange={event => {setContact(event.target.value); setError('');}} /> :
                <div className="otp-phone"><span>+91</span><input key="phone" ref={input} type="tel" autoComplete="tel-national"
                    inputMode="numeric" value={contact} aria-describedby={error ? 'account-code-error' : undefined}
                    aria-invalid={Boolean(error)} onChange={event => {setContact(event.target.value.replace(/\D/g, '').slice(0, 10)); setError('');}} /></div>}
        </label>}
        {error && <p id="account-code-error" className="auth-notice error" role="alert">{t(error)}</p>}
        <button className={`btn primary block${!challenge && !isEmail ? ' whatsapp-button' : ''}`} type="submit"
            disabled={busy || (challenge ? code.length !== 6 || expired : wait > 0)}>
            {challenge ? <ShieldCheck size={18} aria-hidden="true" /> : isEmail ? <Mail size={18} aria-hidden="true" /> : <WhatsAppIcon />}
            {busy ? t('Please wait…') : challenge ? t(purpose === 'login' ? 'Log in' : 'Check code') : wait
                ? t('Try again in {seconds}s', {seconds: wait}) : t(isEmail ? 'Email me a code' : 'Send code on WhatsApp')}
            {!busy && <ArrowRight size={18} aria-hidden="true" />}
        </button>
        {challenge && <div className="otp-actions">
            <button type="button" disabled={busy || wait > 0} onClick={send}>
                <RotateCw size={16} aria-hidden="true" />{wait ? t('Resend code in {seconds}s', {seconds: wait}) : t('Resend code')}
            </button>
            <button type="button" disabled={busy} onClick={() => {setChallenge(''); setCode(''); setError(''); setWait(0);}}>
                {t(isEmail ? 'Change email' : 'Change number')}
            </button>
        </div>}
    </form>;
}
