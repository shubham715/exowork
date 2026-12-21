import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { BriefcaseBusiness, Check, Copy, Send, Share2 } from 'lucide-react';
import { Modal } from './UI.jsx';
import { WorkspaceAction } from './WorkspaceUI.jsx';
import { formatJobLocations } from '../features/jobLocations.mjs';
import '../pages/public/shared-job.css';

function ShareJobDialog({ job, owner, onClose }) {
    const {t} = useTranslation();
    const linkInput = useRef(null);
    const formId = useId();
    const [recipients, setRecipients] = useState('');
    const [copyStatus, setCopyStatus] = useState('');
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    const url = new URL(`/jobs/${job.id}`, window.location.origin).href;

    const emails = [...new Map(recipients.split(/[\s,;]+/).filter(Boolean)
        .map(email => [email.toLowerCase(), email])).values()];
    const tooMany = emails.length > 3;
    const copied = copyStatus === 'Copied';

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopyStatus(''), 3000);
        return () => clearTimeout(timer);
    }, [copied]);

    async function copyLink() {
        try {
            await navigator.clipboard.writeText(url);
            setCopyStatus('Copied');
        } catch {
            linkInput.current.focus();
            linkInput.current.select();
            const copied = document.execCommand?.('copy');
            setCopyStatus(copied ? 'Copied' : 'Link selected. Use your device’s copy command.');
        }
    }

    async function sendEmail(event) {
        event.preventDefault();
        if (sending || tooMany) return;
        setError('');
        if (!emails.length) {
            setError('Enter at least one email address.');
            return;
        }
        setSending(true);
        try {
            const api = owner ? 'employer-api' : 'candidate-api';
            await axios.post(`/${api}/jobs/${job.id}/share`, { emails });
            setSent(true);
            setRecipients('');
        } catch (failure) {
            const { status, data } = failure.response || {};
            const validationError = Object.values(data?.errors || {})[0]?.[0];
            const messages = {
                404: 'This job is no longer available to share.',
                429: 'Too many emails sent. Try again in a few minutes.',
                503: 'Email delivery is unavailable. You can still copy the job link.',
            };
            setError(validationError
                ? 'Check that each email address is valid.'
                : messages[status] || 'Could not send the email. Please try again.');
        } finally {
            setSending(false);
        }
    }

    if (sent) {
        return <Modal key="sent" open className="share-job-success" onClose={onClose}
            title={<>
                <span className="share-success-icon" aria-hidden="true"><Check size={32} strokeWidth={3}/></span>
                {t('Job link sent by email.')}
            </>}/>;
    }

    return <Modal open title={t("Share job")} className="share-job-dialog"
        onClose={()=>{if(!sending)onClose();}}>
        <div className="share-job-preview">
            <span><BriefcaseBusiness size={22}/></span>
            <div><strong>{job.title}</strong>{formatJobLocations(job) && <small>{formatJobLocations(job)}</small>}</div>
        </div>
        <div className="share-job-option">
            <label htmlFor={`${formId}-link`}>{t('Job link')}</label>
            <div className="share-job-link">
                <input id={`${formId}-link`} ref={linkInput} readOnly value={url} onFocus={event=>event.target.select()}/>
                <WorkspaceAction variant="secondary" icon={copied ? Check : Copy} onClick={copyLink}
                    className={copied ? 'is-copied' : ''} aria-live="polite">
                    {copied ? t('Copied') : t('Copy link')}
                </WorkspaceAction>
            </div>
            <div className="share-job-copy-status" role="status">{!copied && t(copyStatus)}</div>
        </div>
        <div className="share-job-divider">{t('OR')}</div>
        <form className="share-job-option share-job-email" onSubmit={sendEmail}>
            <label htmlFor={`${formId}-emails`}>{t('Share by email')}</label>
            <small id={`${formId}-hint`}>{t('Enter up to 3 email addresses, separated by commas or new lines.')}</small>
            <textarea id={`${formId}-emails`} aria-describedby={`${formId}-hint`} rows={3}
                placeholder={t('Enter email addresses')} value={recipients} disabled={sending}
                aria-invalid={tooMany || undefined}
                onChange={event=>{setRecipients(event.target.value);setError('');}}/>
            {(tooMany || error) && <p role="alert">{tooMany ? t('You can share with up to 3 people at a time.') : t(error)}</p>}
            <button className="btn primary" type="submit" disabled={sending || tooMany || !recipients.trim()}>
                <Send size={16} aria-hidden="true"/>{sending ? t('Sending…') : t('Share link')}
            </button>
        </form>
    </Modal>;
}

export default function ShareJobButton({ job, owner = false }) {
    const {t} = useTranslation();
    const [open, setOpen] = useState(false);
    return <>
        <WorkspaceAction variant="secondary" icon={Share2} aria-haspopup="dialog" aria-label={`Share ${job.title}`} onClick={()=>setOpen(true)}>{t("Share")}</WorkspaceAction>
        {open && createPortal(<ShareJobDialog job={job} owner={owner} onClose={()=>setOpen(false)}/>, document.body)}
    </>;
}
