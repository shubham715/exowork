import {useCallback, useEffect, useRef, useState} from 'react';
import axios from 'axios';

export default function useCandidateProgress({phone, scope, data, step, setData, setStep, restored, enabled}) {
    const active = Boolean(enabled && phone);
    const [attempt, setAttempt] = useState(0);
    const [ready, setReady] = useState(!active), [status, setStatus] = useState(''), [savedAt, setSavedAt] = useState('');
    const [photoUrl, setPhotoUrl] = useState('');
    const queue = useRef(Promise.resolve()), stopped = useRef(false), lastStep = useRef(step);
    const latest = useRef({data, step}); latest.current = {data, step};
    useEffect(() => {
        if (!active) return;
        let cancelled = false;
        axios.get('/auth/candidate-progress', {params: {invite_token: scope}, timeout: 8000}).then(({data: response}) => {
            if (cancelled) return;
            const localHasProgress = restored && Boolean(latest.current.data.fullName || latest.current.data.firstName) && latest.current.step >= (response.draft?.last_step || 1);
            if (response.draft && !localHasProgress) {
                setData(current => ({...current, ...response.draft.data, whatsapp: phone, password: '', passwordConfirmation: '', terms: true, privacy: true}));
                const resumeStep = Math.max(1, Math.min(5, response.draft.last_step));
                lastStep.current = resumeStep;
                setStep(resumeStep);
            }
            if (response.draft && localHasProgress) setData(current => ({...current, aadhaar: response.draft.data.aadhaar || ''}));
            setPhotoUrl(response.draft?.photo_url || '');
            setSavedAt(response.draft?.saved_at || '');
            setReady(true);
        }).catch(() => {if (!cancelled) setStatus('restore-error');});
        return () => {cancelled = true;};
    }, [active, phone, scope, attempt]);

    const save = useCallback((snapshot = latest.current, {strict = false} = {}) => {
        if (!active || stopped.current) return Promise.resolve();
        setStatus('saving');
        const task = queue.current.catch(() => {}).then(async () => {
            if (stopped.current) return;
            const {data: response} = await axios.put('/auth/candidate-progress', {data: snapshot.data, last_step: snapshot.step, invite_token: scope}, {timeout: 8000, headers: {'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content}});
            setSavedAt(response.draft.saved_at); setStatus('saved');
        });
        queue.current = task;
        return task.catch(error => {setStatus('offline');if(strict)throw error;});
    }, [active, scope]);

    useEffect(() => {
        if (!active || !ready || stopped.current) return;
        const changedStep = lastStep.current !== step;
        lastStep.current = step;
        if (changedStep) {save(); return;}
        const timer = setTimeout(() => save(), 750);
        return () => clearTimeout(timer);
    }, [active, ready, data, step, save]);
    useEffect(() => {
        if (!active || !ready) return;
        const retry = () => save();
        const hidden = () => {if (document.visibilityState === 'hidden') save();};
        window.addEventListener('online', retry); document.addEventListener('visibilitychange', hidden);
        return () => {window.removeEventListener('online', retry); document.removeEventListener('visibilitychange', hidden);};
    }, [active, ready, save]);
    const finish = async () => {stopped.current = true; await queue.current.catch(() => {});};
    return {ready, status, savedAt, photoUrl, save, finish, resume: () => {stopped.current = false;}, retry: () => {setStatus(''); setAttempt(value => value + 1);}};
}
