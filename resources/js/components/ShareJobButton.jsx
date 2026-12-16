import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React, { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { BriefcaseBusiness, Check, Copy, Mail, Share2 } from 'lucide-react';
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
    const [mailStatus, setMailStatus] = useState('');
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    const url = new URL(`/jobs/${job.id}`, window.location.origin).href;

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
        if (sending) return;
        const emails = [...new Map(recipients.split(/[\s,;]+/).filter(Boolean)
            .map(email => [email.toLowerCase(), email])).values()];
        setError('');
        setMailStatus('');
        if (!emails.length || emails.length > 10) {
            setError('Enter between 1 and 10 email addresses.');
            return;
        }
        setSending(true);
        try {
            const api = owner ? 'employer-api' : 'candidate-api';
            await axios.post(`/${api}/jobs/${job.id}/share`, { emails });
            setMailStatus(emails.length === 1 ? 'Email sent.' : `Email sent to ${emails.length} recipients.`);
            setRecipients('');
        } catch (failure) {
            const { status, data } = failure.response || {};
            const validationError = Object.values(data?.errors || {})[0]?.[0];
            const messages = {
                404: 'This job is no longer available to share.',
                429: 'Too many emails sent. Try again in a few minutes.',
                503: data?.message,
            };
            setError(validationError
                ? 'Check that each email address is valid.'
                : messages[status] || 'Could not send the email. Please try again.');
        } finally {
            setSending(false);
        }
    }

    return <Modal open title={t("Share job")} className="share-job-dialog"
        onClose={()=>{if(!sending)onClose();}}
        footer={<>
            <WorkspaceAction variant="secondary" onClick={onClose} disabled={sending}>{t("Close")}</WorkspaceAction>
            <button className="btn primary" type="submit" form={formId} disabled={sending || !recipients.trim()}>
                <Mail size={16}/>{sending ? t("Sending…") : t("Send email")}
            </button>
        </>}>
        <div className="share-job-preview">
            <span><BriefcaseBusiness size={22}/></span>
            <div><strong>{job.title}</strong>{formatJobLocations(job) && <small>{formatJobLocations(job)}</small>}</div>
        </div>
        <label className="field-label" htmlFor={`${formId}-link`}>{t("Job link")}</label>
        <div className="share-job-link">
            <input id={`${formId}-link`} ref={linkInput} readOnly value={url}/>
            <WorkspaceAction variant="secondary" icon={copyStatus === 'Copied' ? Check : Copy} onClick={copyLink}>
                {copyStatus === 'Copied' ? t("Copied") : t("Copy link")}
            </WorkspaceAction>
        </div>
        <div className="share-job-copy-status" role="status">{copyStatus}</div>
        <form id={formId} className="share-job-email" onSubmit={sendEmail}>
            <label className="field-label" htmlFor={`${formId}-emails`}>{t("Recipient email addresses")}</label>
            <textarea id={`${formId}-emails`} aria-describedby={`${formId}-hint`} rows={3}
                placeholder={t("Enter email addresses")} value={recipients} maxLength={2600} disabled={sending}
                onChange={event=>{setRecipients(event.target.value);setError('');setMailStatus('');}}/>
            <small id={`${formId}-hint`}>{t("Add up to 10 addresses, separated by commas or new lines.")}</small>
            {error && <p role="alert">{error}</p>}
            <div className="share-job-mail-status" role="status">{mailStatus}</div>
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
