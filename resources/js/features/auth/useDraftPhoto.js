import {useRef, useState} from 'react';
import axios from 'axios';

export default function useDraftPhoto({enabled, scope, initialUrl, onError}) {
    const [override, setOverride] = useState(null), [saving, setSaving] = useState(false);
    const queue = useRef(Promise.resolve()), sequence = useRef(0), lastError = useRef(null);
    const url = override ?? initialUrl;
    const change = (file, name) => {
        if (!enabled) return;
        const current = ++sequence.current, previous = url;
        if (!file) setOverride('');
        lastError.current = null;
        setSaving(true);
        queue.current = queue.current.catch(() => {}).then(async () => {
            const headers = {'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content};
            let response;
            if (file) {
                const form = new FormData(); form.append('photo', file); form.append('name', name || ''); form.append('invite_token', scope);
                response = await axios.post('/auth/candidate-progress/photo', form, {headers, timeout: 15000});
            } else response = await axios.delete('/auth/candidate-progress/photo', {data: {invite_token: scope}, headers, timeout: 8000});
            if (sequence.current === current) {lastError.current=null;setOverride(response.data.photo_url || ''); onError(undefined);}
        }).catch(error => {
            if (sequence.current === current) {
                lastError.current=error;
                if (!file) setOverride(previous);
                onError(error.response?.data?.errors?.photo || ['Your photo could not be saved. Please try again.']);
            }
        }).finally(() => {if (sequence.current === current) setSaving(false);});
    };
    return {url, saving, change, flush: async () => {await queue.current;if(lastError.current)throw lastError.current;}};
}
