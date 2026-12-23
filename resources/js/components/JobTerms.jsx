import React from 'react';
import {useTranslation} from '../i18n/LocaleProvider.jsx';

export const preferenceLabels = {
    industry:'Previous industry experience', degree:'Degree / specialization', gender:'Gender',
    age_min:'Minimum age (years)', age_max:'Maximum age (years)', distance:'Preferred distance (km)',
    languages:'Regional languages', assets:'Required assets or certificates',
};

export function jobPreferences(job) {
    return typeof job.requirements==='string' ? JSON.parse(job.requirements) || {} : job.requirements || {};
}

export function JobPreferences({job}) {
    const {t,intlLocale} = useTranslation();
    const values = jobPreferences(job);
    const rows = Object.entries(preferenceLabels).filter(([key])=>values?.[key]);
    if (!rows.length) return null;
    return <dl className="job-preferences">{rows.map(([key,label])=>
        <div key={key}><dt>{t(label)}</dt><dd>{['age_min','age_max','distance'].includes(key) ?
            new Intl.NumberFormat(intlLocale).format(values[key]) : key==='gender' ? t(values[key]) : values[key]}</dd></div>)}</dl>;
}

// Keep a plain-text copy for search, sharing and older clients. Only render supported text operations.
export function textOps(text, format) {
    try {
        const ops = JSON.parse(format);
        if (Array.isArray(ops) && ops.every(op=>typeof op?.insert==='string') &&
            ops.map(op=>op.insert).join('').trim() === (text || '').trim()) return ops.map(({insert,attributes:a})=>({
                insert, attributes:{
                    ...(a?.bold===true && {bold:true}), ...(a?.italic===true && {italic:true}),
                    ...(a?.underline===true && {underline:true}),
                    ...(['ordered','bullet'].includes(a?.list) && {list:a.list}),
                },
            }));
    } catch { /* Legacy posts contain plain text only. */ }
    return [{insert:(text || '')+'\n'}];
}

export function JobText({text,format}) {
    const lines = [];
    let parts = [], number = 0;
    for (const {insert,attributes} of textOps(text,format)) {
        insert.split('\n').forEach((piece,index)=>{
            if (index) {
                const list = attributes?.list;
                number = list==='ordered' ? number+1 : 0;
                lines.push(<div key={lines.length}>{number ? number+'. ' : list==='bullet' ? '• ' : ''}{parts.length ? parts : <br/>}</div>);
                parts = [];
            }
            if (piece) parts.push(<span key={parts.length} style={{
                fontWeight:attributes?.bold ? 700 : 400, fontStyle:attributes?.italic ? 'italic' : 'normal',
                textDecoration:attributes?.underline ? 'underline' : 'none',
            }}>{piece}</span>);
        });
    }
    return <div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{lines}{parts}</div>;
}
