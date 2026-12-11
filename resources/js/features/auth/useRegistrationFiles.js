import {packFiles, unpackFiles} from './registrationFiles.mjs';
import {useEffect, useRef, useState} from 'react';

const database = () => new Promise((resolve, reject) => {
    const request = indexedDB.open('exo-registration-files', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('File storage is blocked.'));
});
async function access(key, mode, value) {
    const db = await database();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = db.transaction('drafts', mode === 'get' ? 'readonly' : 'readwrite');
            const store = transaction.objectStore('drafts');
            const request = mode === 'get' ? store.get(key) : mode === 'delete' ? store.delete(key) : store.put(value, key);
            transaction.oncomplete = () => resolve(request.result);
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
        });
    } finally {db.close();}
}
export default function useRegistrationFiles(key, files, setFiles, enabled) {
    const queue = useRef(Promise.resolve()), stopped = useRef(false);
    const [loadedKey, setLoadedKey] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!enabled) return;
        let active = true;
        access(key, 'get').then(async saved => {
            const restored = saved && Date.now() - saved.updatedAt < 30 * 86400000 ? await unpackFiles(saved.files) : {};
            if (active) {
                setFiles(restored);
                if (Object.keys(saved?.files || {}).some(name => saved.files[name] && !restored[name])) setError('Some saved files could not be read. Please reattach any missing files.');
            }
        }).catch(() => {if (active) setError('Files cannot be saved on this browser. Reattach them if you refresh.');})
            .finally(() => {if (active) setLoadedKey(key);});
        return () => {active = false;};
    }, [key, enabled]);
    useEffect(() => {
        if (!enabled || loadedKey !== key) return;
        if (stopped.current) return;
        queue.current = queue.current.catch(() => {}).then(async () => {
            const snapshot = await packFiles(files);
            if (!stopped.current) await access(key, 'put', {files: snapshot, updatedAt: Date.now()});
        }).catch(() => setError('Files could not be saved on this browser. Reattach them if you refresh.'));
    }, [key, files, loadedKey, enabled]);
    return {ready: !enabled || loadedKey === key, error, flush: async () => {if(!enabled)return;await queue.current;await access(key, 'put', {files:await packFiles(files),updatedAt:Date.now()});}, clear: async () => {stopped.current = true; await queue.current; await access(key, 'delete').catch(() => {});}};
}
