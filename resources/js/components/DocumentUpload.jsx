import {useTranslation} from '../i18n/LocaleProvider.jsx';
import {snapshotFile} from '../features/auth/registrationFiles.mjs';
import React, {useEffect, useRef, useState} from 'react';
import {FileText, Upload, X} from 'lucide-react';

export function documentError(file, accept) {
  const extension = `.${file.name.split('.').pop().toLowerCase()}`;
  if (!accept.split(',').includes(extension)) return 'Choose a file in one of the listed formats.';
  if (!file.size) return 'This file is empty. Choose another file.';
  if (file.size > 5 * 1024 * 1024) return 'This file is too large. Choose a file up to 5 MB.';
  return '';
}

export default function DocumentUpload({name, label, action, accept, hint, file, error, onChange, onError}) {
  const {t} = useTranslation();
  const input = useRef(null);
  const [fileUrl,setFileUrl]=useState('');
  useEffect(()=>{if(!(file instanceof Blob)){setFileUrl('');return;}const url=URL.createObjectURL(file);setFileUrl(url);return()=>URL.revokeObjectURL(url);},[file]);
  const [reading, setReading] = useState(false);
  const sequence = useRef(0);
  const choose = async event => {
    const next = event.target.files?.[0];
    const picker = event.target, attempt = ++sequence.current;
    if (!next) return;
    const failure = documentError(next, accept);
    if (failure) { picker.value=''; onError(failure); return; }
    setReading(true);
    try {const copy=await snapshotFile(next);if(attempt===sequence.current){onError(undefined);onChange(copy);}}
    catch {onError('This file could not be read. Please choose it again.');}
    finally {picker.value='';if(attempt===sequence.current)setReading(false);}
  };
  return <section className={`reg-document-upload${file?' has-file':''}${error?' has-error':''}`} aria-labelledby={`${name}-title`}>
    <div className="reg-document-upload-head"><span className="reg-document-icon">{file?<FileText aria-hidden="true"/>:<Upload aria-hidden="true"/>}</span><div><h4 id={`${name}-title`}>{label}</h4><span className="reg-document-optional">{t("Optional")}</span></div></div>
    {file?<div className="reg-document-file" role="status"><strong>{file.name}</strong><small>{file.name.split('.').pop().toUpperCase()} · {file.size<1024*1024?`${Math.max(1,Math.ceil(file.size/1024))} KB`:`${(file.size/1024/1024).toFixed(1)} MB`}{t(" · Ready to upload")}</small></div>:<p id={`${name}-hint`}>{hint}</p>}
    <input ref={input} className="reg-sr-only" tabIndex={-1} type="file" accept={accept} aria-label={action} aria-describedby={`${name}-hint${error?` ${name}-error`:''}`} onChange={choose}/>
    <div className="reg-document-actions">{fileUrl&&<a className="btn ghost" aria-label={t('Open {label}', {label: label.toLowerCase()})} href={fileUrl} target="_blank" rel="noopener noreferrer">{t("Open file")}</a>}<button type="button" disabled={reading} className="btn ghost" onClick={()=>input.current?.click()} aria-label={file?t('Change {label}', {label: label.toLowerCase()}):action}>{reading?t("Reading file..."):file?t("Change file"):action}</button>{file&&<button type="button" className="btn ghost reg-document-remove" disabled={reading} aria-label={t('Remove {label}', {label: label.toLowerCase()})} onClick={()=>onChange(null)}><X size={16} aria-hidden="true"/>{t("Remove")}</button>}</div>
    {file&&<small id={`${name}-hint`} className="reg-document-formats reg-sr-only">{hint}</small>}
    {error&&<p className="reg-error" id={`${name}-error`} role="alert">{t(error[0])}</p>}
  </section>;
}
