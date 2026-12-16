import hindi from './hi.json' with {type: 'json'};

export const defaultLocale = 'en';
export const intlLocales = {en: 'en-IN', hi: 'hi-IN'};

export function formatMessage(locale, message, values = {}) {
    if (typeof message !== 'string') return message;

    const key = message.trim();
    const translation = locale === 'hi' && Object.hasOwn(hindi, key) ? hindi[key] : key;
    const formatted = translation.replace(/\{(\w+)\}/g, (match, name) =>
        Object.hasOwn(values, name) ? String(values[name]) : match,
    );

    return key ? message.replace(key, () => formatted) : message;
}
