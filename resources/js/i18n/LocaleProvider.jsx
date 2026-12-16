import React, {createContext, useContext, useEffect, useId, useMemo, useRef, useState} from 'react';
import {Check, ChevronDown, Languages} from 'lucide-react';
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

const languageNames = {en: 'English', hi: 'हिन्दी'};

export function LanguageSelector({placement = 'inline'}) {
    const {locale, t, setLocale} = useTranslation();
    const [open, setOpen] = useState(false);
    const id = useId();
    const root = useRef(null);
    const trigger = useRef(null);
    const selected = useRef(null);

    useEffect(() => {
        if (!open) return;
        selected.current?.focus();
        const outside = event => {
            if (!root.current?.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', outside);
        return () => document.removeEventListener('pointerdown', outside);
    }, [open]);

    const close = () => {
        setOpen(false);
        trigger.current?.focus();
    };

    return <div ref={root} className={`exo-language exo-language--${placement}`}
        onBlur={event => {if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);}}
        onKeyDown={event => {
            if (event.key !== 'Escape' || !open) return;
            event.preventDefault();
            close();
        }}>
        <button ref={trigger} className="exo-language-trigger" type="button" aria-label={t('Change language')}
            title={t('Change language')} aria-expanded={open} aria-controls={open ? id : undefined}
            onClick={() => setOpen(value => !value)}>
            <Languages size={19} aria-hidden="true" />
            {placement === 'drawer' && <><span>{t('Language')}</span><b lang={locale}>{languageNames[locale]}</b><ChevronDown size={16} aria-hidden="true" /></>}
        </button>
        {open && <div id={id} className="exo-language-panel" role="group" aria-label={t('Choose your language')}>
            {Object.entries(languageNames).map(([value, name]) => <button key={value} type="button"
                ref={locale === value ? selected : undefined} aria-pressed={locale === value}
                onClick={() => {setLocale(value); close();}}>
                <span lang={value}>{name}</span>{locale === value && <Check size={16} aria-hidden="true" />}
            </button>)}
        </div>}
    </div>;
}

export function FooterLanguageToggle() {
    const {locale, setLocale, t} = useTranslation();
    const next = locale === 'hi' ? 'en' : 'hi';
    return <button className="exo-language-toggle" type="button"
        aria-label={t(next === 'en' ? 'Switch to English' : 'Switch to Hindi')} onClick={() => setLocale(next)}>
        <Languages size={17} aria-hidden="true" /><span lang={next}>{languageNames[next]}</span>
    </button>;
}
