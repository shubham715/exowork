import {useCallback, useLayoutEffect} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {readRegistrationStep, registrationStepUrl} from './registrationStepUrl.mjs';

export default function useRegistrationStepUrl({step, setStoredStep, ready, maxStep}) {
    const location = useLocation(), navigate = useNavigate();
    useLayoutEffect(() => {
        if (!ready) return;
        const requested = readRegistrationStep(location.search);
        const next = Math.min(requested ?? step, maxStep);
        if (next !== step) setStoredStep(next);
        const canonical = registrationStepUrl(location.pathname, location.search, next);
        if (`${location.pathname}${location.search}` !== canonical) navigate(canonical, {replace: true});
    }, [ready, location.pathname, location.search, maxStep, step, navigate, setStoredStep]);

    return useCallback(next => {
        const target = typeof next === 'function' ? next(step) : next;
        // The URL is the source of truth; history changes drive the rendered step.
        navigate(registrationStepUrl(location.pathname, location.search, target));
    }, [step, location.pathname, location.search, navigate]);
}
