import {useEffect, useState} from 'react';
import {readRegistrationDraft, registrationDraftKey, writeRegistrationDraft} from './registrationDraft.mjs';
export default function useRegistrationDraft(role, phone, defaults, initialStep = 1, scope = '') {
    const key = registrationDraftKey(role, phone, scope);
    const [initial] = useState(() => readRegistrationDraft(key, defaults, initialStep));
    const [data, setData] = useState(initial.data), [step, setStep] = useState(initial.step), [complete, setComplete] = useState(false);
    useEffect(() => { if (!complete) writeRegistrationDraft(key, data, step); }, [key, data, step, complete]);
    const clear = () => { setComplete(true); try { sessionStorage.removeItem(key); } catch {} };
    return {data, setData, step, setStep, clear, restored: initial.restored};
}
