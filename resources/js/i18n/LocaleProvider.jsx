import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {Languages} from 'lucide-react';
import {defaultLocale, formatMessage, intlLocales} from './messages.mjs';

const LocaleContext = createContext({
    locale: defaultLocale,
    intlLocale: intlLocales[defaultLocale],
    t: (message, values) => formatMessage(defaultLocale, message, values),
});

export function LocaleProvider({children}) {
    const [locale, setLocale] = useState(() =>
        document.documentElement.lang === 'hi' ? 'hi' : defaultLocale,
    );

    useEffect(() => {
        document.documentElement.lang = locale;
    }, [locale]);

    const context = useMemo(() => ({
        locale,
        intlLocale: intlLocales[locale],
        t: (message, values) => formatMessage(locale, message, values),
        setLocale: nextLocale => {
            if (!Object.hasOwn(intlLocales, nextLocale)) return;
            const secure = location.protocol === 'https:' ? '; Secure' : '';
            document.cookie = 'exowork_locale=' + nextLocale + '; Max-Age=31536000; Path=/; SameSite=Lax' + secure;
            setLocale(nextLocale);
        },
    }), [locale]);

    return <LocaleContext.Provider value={context}>{children}</LocaleContext.Provider>;
}

export const useTranslation = () => useContext(LocaleContext);

export function LanguageSelector() {
    const {locale, t, setLocale} = useTranslation();
    return <label className="exo-language">
        <Languages size={17} aria-hidden="true"/>
        <select aria-label={t('Language')} value={locale} onChange={event => setLocale(event.target.value)}>
            <option value="en" lang="en">English</option>
            <option value="hi" lang="hi">हिन्दी</option>
        </select>
    </label>;
}
