import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {Check, FileText, Mail, MessageCircle, Minus, Pencil, ShieldCheck, UserRound} from 'lucide-react';
import ProfilePassword from '../../components/ProfilePassword.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import {WorkspaceAction, WorkspaceHeader} from '../../components/WorkspaceUI.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import './candidate-privacy.css';

export default function CandidatePrivacy() {
    const {t} = useTranslation();
    const [candidate, setCandidate] = useState(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        axios.get('/candidate-api/profile/details', {signal: controller.signal})
            .then(({data}) => {
                if (data.candidate) setCandidate(data.candidate);
                else setFailed(true);
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            });
        return () => controller.abort();
    }, [attempt]);

    return <>
        <WorkspaceHeader title={t('Privacy & account')}
            description={t('Review your account details and choose how EXOWORK can contact you.')}/>
        {failed ? <div className="privacy-panel privacy-resource" role="alert">
            <span>{t('Could not load your account details. Please try again.')}</span>
            <WorkspaceAction variant="secondary" onClick={() => {
                setFailed(false);
                setAttempt(value => value + 1);
            }}>{t('Try again')}</WorkspaceAction>
        </div> : candidate ? <PrivacySettings candidate={candidate}/> :
            <LoadingSkeleton label={t('Loading your account…')}/>}
    </>;
}

function PrivacySettings({candidate}) {
    const {t} = useTranslation();
    const name = candidate.full_name || [candidate.first_name, candidate.last_name].filter(Boolean).join(' ');
    const channels = [
        [t('WhatsApp'), candidate.whatsapp_consent],
        [t('Phone calls'), candidate.call_consent],
        [t('SMS'), candidate.sms_consent],
        [t('Email'), candidate.email_consent],
    ];

    return <div className="candidate-privacy">
        <section className="privacy-panel">
            <h2><UserRound aria-hidden="true"/>{t('Your account')}</h2>
            <dl>
                <div><dt>{t('Name')}</dt><dd>{name || t('Not recorded')}</dd></div>
                <div><dt>{t('Candidate ID')}</dt><dd>{candidate.candidate_code || t('Not assigned')}</dd></div>
                <div><dt>{t('Mobile')}</dt><dd>{candidate.whatsapp || t('Not recorded')}</dd></div>
                <div><dt>{t('Email')}</dt><dd>{candidate.email || t('Not recorded')}</dd></div>
            </dl>
            <div className="privacy-actions">
                <WorkspaceAction to="../profile" variant="secondary" icon={Pencil}>{t('Edit profile')}</WorkspaceAction>
                <ProfilePassword to="../profile#password"/>
            </div>
        </section>
        <section className="privacy-panel">
            <h2><MessageCircle aria-hidden="true"/>{t('How we contact you')}</h2>
            <dl>
                {channels.map(([label, allowed]) => <div key={label}>
                    <dt>{label}</dt>
                    <dd>{allowed == null ? t('Not recorded') : allowed ?
                        <span className="status active"><Check size={14} aria-hidden="true"/>{t('Allowed')}</span> :
                        <span className="status"><Minus size={14} aria-hidden="true"/>{t('Not allowed')}</span>}
                    </dd>
                </div>)}
            </dl>
            <div className="privacy-actions">
                <WorkspaceAction to="../consent" icon={ShieldCheck}>{t('Manage preferences')}</WorkspaceAction>
            </div>
        </section>
        <div className="privacy-panel privacy-resources">
            <section className="privacy-resource">
                <FileText aria-hidden="true"/>
                <div>
                    <h2>{t('Resume & documents')}</h2>
                    <p>{t('Check your resume and documents before applying for a job.')}</p>
                </div>
                <WorkspaceAction to="../resume" variant="secondary" icon={FileText}>{t('View resume')}</WorkspaceAction>
            </section>
            <section className="privacy-resource">
                <ShieldCheck aria-hidden="true"/>
                <div>
                    <h2>{t('Account support')}</h2>
                    <p>{t('For help signing in, a copy of your data or account deletion, email EXOWORK with your candidate ID.')}</p>
                </div>
                <a className="btn ghost" href="mailto:contact@exowork.in"><Mail aria-hidden="true"/>{t('Contact support')}</a>
            </section>
        </div>
    </div>;
}
