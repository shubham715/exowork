import React, {useEffect, useState, useRef} from 'react';
import axios from 'axios';
import {KeyRound, Mail, MessageCircle, Save, X} from 'lucide-react';
import {WorkspaceAction as Action, WorkspaceHeader} from './WorkspaceUI.jsx';
import {useTranslation} from '../i18n/LocaleProvider.jsx';

const url = '/auth/profile-password';
const errors = {
    wrong_code: 'That code didn’t work. Check it and try again.',
    code_expired: 'This code is no longer valid. Ask for a new one.',
    unavailable: 'Account details changed. Refresh the page and try again.',
    incorrect: 'The current password is incorrect.',
    unchanged: 'Choose a different password.',
    mismatch: 'Passwords do not match.',
    invalid_password: 'Check the password length and try again.',
    delivery: 'Could not send the code. Try again later or choose another method.',
};

export function ProfilePasswordPage() {
    const {t} = useTranslation();
    return <>
        <WorkspaceHeader title={t('Password')}/>
        <ProfilePassword initiallyOpen/>
    </>;
}

export default function ProfilePassword({initiallyOpen = false, modal = false, to, onDismiss, onSuccess}) {
    const {t, intlLocale} = useTranslation();
    const [account, setAccount] = useState(null);
    const [open, setOpen] = useState(initiallyOpen);
    const [busy, setBusy] = useState(false);
    const [fixed, setFixed] = useState(false);
    const [sent, setSent] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [cooldown, setCooldown] = useState(0);
    useEffect(() => {
        if (!cooldown) return;
        const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        axios.get(url, {signal: controller.signal})
            .then(({data}) => {
                if (typeof data?.has_password !== 'boolean' || !Array.isArray(data.channels)) {
                    setError('Could not load password settings.');
                    return;
                }
                setAccount(data);
            })
            .catch(e => {
                if (controller.signal.aborted) return;
                setError(e.response?.status === 403
                    ? 'Password settings are unavailable in this session. Sign in directly to your account.'
                    : 'Could not load password settings.');
            });
        return () => controller.abort();
    }, [retry]);

    const dialog = useRef(null);
    useEffect(() => {
        if (modal && open && account) dialog.current?.showModal();
    }, [modal, open, account]);

    if (!account) return error ? <div role="alert">{t(error)} <Action variant="secondary" onClick={() => {
        setError(''); setRetry(value => value + 1);
    }}>{t('Try again')}</Action></div> : <span role="status">{t('Loading password settings…')}</span>;

    const change = account.has_password;
    const label = change ? t('Change password') : t('Set password');
    if (to) return <Action to={to} variant="secondary" icon={KeyRound}>{label}</Action>;
    const close = () => {
        dialog.current?.close();
        onDismiss?.();
        setOpen(false);
        setError('');
        setSent('');
        setCooldown(0);
    };

    async function request(channel, fields) {
        setBusy(true);
        setError('');
        try {
            if (channel) {
                const {data} = await axios.post(url + '/code', {channel});
                setFixed(data.fixed_test_code);
                setSent(channel);
                setCooldown(data.retry_after ?? 60);
            } else {
                await axios.put(url, fields);
                const message = change ? 'Password changed.' : 'Password set. You can now sign in with it.';
                setAccount({...account, has_password: true});
                close();
                if (onSuccess) onSuccess(t(message));
                else setSuccess(message);
            }
        } catch (e) {
            const status = e.response?.status;
            const code = e.response?.data?.code;
            if (code === 'code_expired') setSent('');
            setError(status === 429 ? 'Please wait a moment and try again.'
                : [401, 419].includes(status) ? 'Your session has expired. Refresh the page and try again.'
                : errors[code] || 'Could not update password settings. Please try again.');
        } finally {
            setBusy(false);
        }
    }

    function submit(event) {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        if (fields.password !== fields.password_confirmation) return setError(errors.mismatch);
        if (!fields.password.trim() || [...fields.password].length < account.minimum ||
            new TextEncoder().encode(fields.password).length > 72) return setError(errors.invalid_password);
        request(null, fields);
    }

    const form = <form onSubmit={submit} aria-label={label}>
            <strong>{modal && <KeyRound size={20} aria-hidden="true"/>}{label}</strong>
            {modal && change && <span>{t('Enter your current password, then choose a new one.')}</span>}
            {!change && <>
                <span>{account.channels.length ? t('Verify your identity with a one-time code. The code expires in 5 minutes.')
                    : t('Contact support to add a phone number or email address.')}</span>
                <div className="password-actions">
                    {account.channels.map(channel => <Action key={channel} disabled={busy || (sent === channel && cooldown > 0)}
                        variant={sent || channel !== account.channels[0] ? 'secondary' : 'primary'}
                        icon={channel === 'email' ? Mail : MessageCircle} onClick={() => request(channel)}>
                        {sent === channel && cooldown > 0
                            ? t('Resend in {seconds}s', {seconds: new Intl.NumberFormat(intlLocale).format(cooldown)})
                            : channel === 'email' ? t('Send email OTP') : t('Send WhatsApp OTP')}
                    </Action>)}
                </div>
                {sent && <span role="status">{fixed ? t('Enter test code 123456. No WhatsApp message was sent.') : sent === 'email' ? t('Code sent by email.') : t('Code sent by WhatsApp.')}</span>}
            </>}
            {(change || sent) && <>
                {change ? <label>{t('Current password')}<input required name="current_password" type="password" autoComplete="current-password"/></label>
                    : <label key={sent}>{t('6-digit code')}<input required name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code"/></label>}
                <label>{t('New password')}<input required type="password" name="password" autoComplete="new-password"/></label>
                <span>{t('Use at least {minimum} characters and at most 72 bytes.', {minimum: new Intl.NumberFormat(intlLocale).format(account.minimum)})}</span>
                <label>{t('Confirm new password')}<input required type="password" name="password_confirmation" autoComplete="new-password"/></label>
            </>}
            {error && <span role="alert">{t(error)}</span>}
            <div className="password-actions">
                {(change || sent) && <Action type="submit" icon={Save} disabled={busy}>{label}</Action>}
                <Action variant="secondary" icon={X} disabled={busy} onClick={close}>{t('Cancel')}</Action>
            </div>
        </form>;

    return <div className="profile-password">
        {(!open || modal) && <Action variant="secondary" icon={KeyRound} onClick={() => {
            setSuccess(''); setOpen(true);
        }}>{label}</Action>}
        {success && <span role="status">{t(success)}</span>}
        {open && (modal ? <dialog className="password-dialog" aria-label={label} ref={dialog}
            onCancel={event => {event.preventDefault(); if (!busy) close();}}>
            {form}
        </dialog> : form)}
    </div>;
}
