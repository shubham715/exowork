const lifetime = 2 * 60 * 60 * 1000;
const excluded = /password|aadhaar|verification.?token|^terms$|^privacy$|terms_accepted|privacy_accepted/i;
export const registrationDraftKey = (role, phone, scope = '') => `exo-registration:${role}:${phone || 'unverified'}:${scope}`;
export function readRegistrationDraft(key, defaults, initialStep = 1) {
    try {
        const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
        if (!saved || Date.now() - saved.updatedAt > lifetime) return {data: defaults, step: initialStep, restored: false};
        const allowed = Object.fromEntries(Object.entries(saved.data || {}).filter(([field, value]) =>
            Object.hasOwn(defaults, field) && !excluded.test(field) && typeof value === typeof defaults[field]));
        return {data: {...defaults, ...allowed}, step: Math.max(1, Math.min(5, Number(saved.step) || initialStep)), restored: true};
    } catch { return {data: defaults, step: initialStep, restored: false}; }
}
export function writeRegistrationDraft(key, data, step) {
    try {
        const safe = Object.fromEntries(Object.entries(data).filter(([field]) => !excluded.test(field)));
        sessionStorage.setItem(key, JSON.stringify({data: safe, step, updatedAt: Date.now()}));
    } catch { /* Storage can be unavailable in private browsing. */ }
}
