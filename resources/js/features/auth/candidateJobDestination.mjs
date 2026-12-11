export function candidateJobDestination(search) {
    const next = new URLSearchParams(search).get('next');
    return /^\/jobs\/[0-9]+\?apply=1$/.test(next || '') ? next : null;
}

export function carryCandidateJobDestination(path, search) {
    const next = candidateJobDestination(search);
    if (!next) return path;

    const [pathname, query] = path.split('?');
    const params = new URLSearchParams(query);
    params.set('next', next);
    return `${pathname}?${params}`;
}
