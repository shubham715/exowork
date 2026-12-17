import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { LanguageSelector, useTranslation } from '../i18n/LocaleProvider.jsx';
import { WorkspaceAction as Action } from './WorkspaceUI.jsx';
import LoadingSkeleton from './LoadingSkeleton.jsx';
import '../backend.css';

export const permissions = { candidates: 'Candidates', employers: 'Employers', jobs: 'Jobs' };
export const outcomes = {
    did_not_respond: 'Did not respond',
    actively_looking: 'Actively looking for a job',
    not_looking: 'Not looking for a job',
    wrong_number: 'Wrong number',
    other: 'Other',
};
const tones = {
    did_not_respond: 'pending',
    actively_looking: 'active',
    wrong_number: 'failed',
    not_looking: 'inactive',
    other: 'scheduled',
};

export function Outcome({ value }) {
    const { t } = useTranslation();
    return <span className={'status ' + (tones[value] || '')}>{t(outcomes[value] || 'Not called')}</span>;
}

export function Dialog({ title, close, busy, children }) {
    const { t } = useTranslation(),
        ref = useRef();
    useEffect(() => {
        const node = ref.current;
        node.showModal();
        return () => node.close();
    }, []);
    return (
        <dialog
            ref={ref}
            className="bm-dialog"
            aria-label={title}
            onCancel={(e) => {
                e.preventDefault();
                if (!busy) close();
            }}
        >
            <div className="bm-bar">
                <h2>{title}</h2>
                <LanguageSelector />
                <Action variant="secondary" icon={X} disabled={busy} onClick={close}>
                    {t('Close')}
                </Action>
            </div>
            {children}
        </dialog>
    );
}

export function useListing(url, params, version = 0) {
    const key = JSON.stringify(params);
    const [result, setResult] = useState({});
    useEffect(() => {
        if (!url) return;
        const controller = new AbortController();
        setResult((previous) => (previous.url === url && previous.key === key ? previous : {}));
        const timer = setTimeout(
            () =>
                axios
                    .get(url, { params: JSON.parse(key), signal: controller.signal })
                    .then(({ data }) => setResult({ data, key, url }))
                    .catch((error) => {
                        if (!axios.isCancel(error)) setResult({ error: true });
                    }),
            180,
        );
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [url, key, version]);
    return result;
}

export function Results({ result, children }) {
    const { t } = useTranslation();
    if (result.error) return <p role="alert">{t('Could not load this listing.')}</p>;
    if (!result.data) return <LoadingSkeleton label={t('Loading…')} />;
    return children(result.data);
}

export function Pager({ rows, change }) {
    const { t, intlLocale } = useTranslation(),
        fmt = new Intl.NumberFormat(intlLocale);
    const page = rows.current_page;
    if (rows.last_page < 2) return null;
    return (
        <div className="bm-bar bm-pages">
            <Action
                variant="secondary"
                icon={ChevronLeft}
                disabled={page <= 1}
                onClick={() => change(page - 1)}
            >
                {t('Previous')}
            </Action>
            {t('Page {page} of {total}', { page: fmt.format(page), total: fmt.format(rows.last_page) })}
            <Action
                variant="secondary"
                endIcon={ChevronRight}
                disabled={page >= rows.last_page}
                onClick={() => change(page + 1)}
            >
                {t('Next')}
            </Action>
        </div>
    );
}

export function Records({ columns, rows, render }) {
    const { t } = useTranslation();
    if (!rows.length) return <p className="bm-empty">{t('No records found.')}</p>;
    return (
        <div className="bm-records">
            <div className="bm-row bm-labels">
                {columns.map((c) => (
                    <strong key={c}>{t(c)}</strong>
                ))}
            </div>
            {rows.map((row) => (
                <article className="bm-row" key={row.id}>
                    {render(row).map((cell, i) => (
                        <div key={columns[i]}>
                            <small className="bm-mobile">{t(columns[i])}</small>
                            {cell}
                        </div>
                    ))}
                </article>
            ))}
        </div>
    );
}
