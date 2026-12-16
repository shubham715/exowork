import {useTranslation} from '../../../i18n/LocaleProvider.jsx';
import RegistrationSkeleton from '../../../components/RegistrationSkeleton.jsx';
import AuthSettingsStatus from './AuthSettingsStatus.jsx';
import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {Link, useNavigate, useLocation} from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import PhoneVerification from './PhoneVerification.jsx';
import AuthAccountPrompt from './AuthAccountPrompt.jsx';
import {carryCandidateJobDestination} from '../candidateJobDestination.mjs';

export default function RegistrationGate({role, children}) {
    const {t} = useTranslation();
    const navigate = useNavigate(), location = useLocation();
    const [settings, setSettings] = useState(null), [proof, setProof] = useState(null);
    const [error, setError] = useState(''), [loading, setLoading] = useState(true), [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let active = true;
        setLoading(true); setError('');
        Promise.all([
            axios.get('/auth/settings', {timeout: 8000}),
            axios.get('/auth/registration-session', {params: {role}, timeout: 8000}),
        ]).then(([options, session]) => {
            if (!active) return;
            setSettings(options.data); setProof(session.data.proof);
        }).catch(() => {
            if (active) setError('Could not restore your registration session. Check your connection and retry.');
        }).finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [role, attempt]);
    useEffect(() => {
        if (role !== 'candidate' || !proof?.registration_url || new URLSearchParams(location.search).has('invite')) return;
        if (proof.registration_url.includes('?invite=')) {
            navigate(carryCandidateJobDestination(proof.registration_url, location.search), {replace: true});
        }
    }, [proof, role, location.search, navigate]);
    if (loading && role === 'candidate' && new URLSearchParams(location.search).has('step')) return <RegistrationSkeleton/>;
    if (loading || error || !settings) return <AuthLayout><AuthSettingsStatus mode="registration" error={error} onRetry={() => setAttempt(value => value + 1)}/></AuthLayout>;
    if (settings.registration_enabled && !proof) return <AuthLayout><div className="login-form">
        <PhoneVerification role={role} purpose="registration" onVerified={setProof}/>
        <AuthAccountPrompt role={role} registering/>
        <Link className="auth-change-role" to={role === 'candidate' ? carryCandidateJobDestination('/register', location.search) : '/register'}>{t("Change account type")}</Link>
    </div></AuthLayout>;
    if (role === 'candidate' && proof?.registration_url?.includes('?invite=') && !new URLSearchParams(location.search).has('invite')) return <RegistrationSkeleton/>;
    return React.cloneElement(children, {key: `${role}:${proof?.phone || ''}`, verifiedPhone: proof?.phone || '', verificationToken: proof?.verification_token || ''});
}
