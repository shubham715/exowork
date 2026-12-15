export function candidateJobDestination(search) {
    const next = new URLSearchParams(search).get('next');
    if (/^\/jobs\/[0-9]+\?apply=1$/.test(next || '')) return next;

    const prefix = '/candidate/opportunities?';
    if (!next?.startsWith(prefix)) return null;
    const params = new URLSearchParams(next.slice(prefix.length));
    const allowed = new URLSearchParams();
    for (const key of ['q', 'location']) {
        const value = params.get(key)?.trim();
        if (value && value.length <= 100) allowed.set(key, value);
    }
    return allowed.size ? `${prefix}${allowed}` : null;
}

export function carryCandidateJobDestination(path, search) {
    const next = candidateJobDestination(search);
    if (!next) return path;

    const [pathname, query] = path.split('?');
    const params = new URLSearchParams(query);
    params.set('next', next);
    return `${pathname}?${params}`;
}
