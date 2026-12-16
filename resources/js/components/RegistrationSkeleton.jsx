import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React from 'react';
import BrandLogo from './BrandLogo.jsx';

export default function RegistrationSkeleton({error, onRetry}) {
    const {t} = useTranslation();
    return <div className="candidate-register auth-registration reg-loading" aria-busy={!error} aria-label={t("Loading saved details")}>
        <header className="reg-top"><span/><div className="reg-brand"><BrandLogo/></div><span/></header>
        <main>
            <aside className="reg-aside" aria-hidden="true"><div className="reg-loading-bar reg-loading-title"/><div className="reg-loading-bar"/></aside>
            <section className="reg-form">
                <div className="reg-form-head" aria-hidden="true"><div className="reg-loading-bar reg-loading-kicker"/><div className="reg-loading-bar reg-loading-title"/><div className="reg-loading-bar reg-loading-description"/></div>
                {error ? <div className="reg-fields"><p role="alert">{t("Your saved details could not be loaded. Check your connection and try again.")}</p><button type="button" className="btn ghost" onClick={onRetry}>{t("Retry")}</button></div> : <div className="reg-fields" aria-hidden="true">{Array.from({length: 6}, (_, index) => <div key={index}><div className="reg-loading-bar reg-loading-label"/><div className="reg-loading-control"/></div>)}</div>}
            </section>
        </main>
    </div>;
}
