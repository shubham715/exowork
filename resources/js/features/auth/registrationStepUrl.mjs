export function readRegistrationStep(search) {
    const value = new URLSearchParams(search).get('step');
    return /^[1-5]$/.test(value || '') ? Number(value) : null;
}

export function registrationStepUrl(pathname, search, step) {
    const params = new URLSearchParams(search);
    params.set('step', String(Math.max(1, Math.min(5, step))));
    return `${pathname}?${params.toString()}`;
}
