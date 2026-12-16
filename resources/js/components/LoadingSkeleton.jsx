import React from 'react';
import {useTranslation} from '../i18n/LocaleProvider.jsx';

export default function LoadingSkeleton({label = 'Loading content', compact = false}) {
    const {t} = useTranslation();
    return <span className={`app-skeleton${compact ? ' app-skeleton--compact' : ''}`} role="status" aria-label={t(label)} aria-busy="true">
        <span className="app-skeleton__content" aria-hidden="true">
            <span className="app-skeleton__heading"/>
            <span className="app-skeleton__description"/>
            <span className="app-skeleton__fields">{Array.from({length: compact ? 2 : 6}, (_, index) => <span className="app-skeleton__field" key={index}><span className="app-skeleton__label"/><span className="app-skeleton__control"/></span>)}</span>
        </span>
    </span>;
}
