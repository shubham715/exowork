import {useTranslation} from '../i18n/LocaleProvider.jsx';
import {snapshotFile} from '../features/auth/registrationFiles.mjs';
import React, {useEffect, useRef, useState} from 'react';
import {Camera, UserRound, X} from 'lucide-react';

export default function ProfilePhotoUpload({file, savedUrl = '', name = '', candidateId = '', saving = false, onChange, error, onError}) {
    const {t} = useTranslation();
    const input = useRef(null);
    const [preview, setPreview] = useState(''), [reading, setReading] = useState(false), [previewFailed, setPreviewFailed] = useState(false);
    const pickSequence = useRef(0);
    useEffect(() => {
        setPreview('');setPreviewFailed(false);
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {setPreview(String(reader.result));setPreviewFailed(false);};
        reader.onerror = () => setPreviewFailed(true);
        reader.readAsDataURL(file);
        return () => {reader.onload = null; reader.onerror = null; if(reader.readyState === 1) reader.abort();};
    }, [file, savedUrl]);
    const hasPhoto = Boolean(file || savedUrl);
    const select = async event => {
        const next = event.target.files?.[0];
        const picker = event.target;
        const attempt = ++pickSequence.current;
        if (!next) return;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) {
            picker.value=''; onError(['Choose a JPG, PNG or WebP photograph.']); return;
        }
        if (!next.size) {picker.value='';onError(['This photo is empty. Please choose another image.']);return;}
        if (next.size > 3 * 1024 * 1024) {
            picker.value='';onError(['Choose a photograph smaller than 3 MB.']); return;
        }
        setReading(true);
        try {const copy = await snapshotFile(next); if(attempt===pickSequence.current){onError(undefined);onChange(copy);}}
        catch {onError(['This photo could not be read. Please choose it again.']);}
        finally {picker.value='';if(attempt===pickSequence.current)setReading(false);}
    };
    return <section className={`reg-photo-upload wide ${error ? 'has-error' : ''}`} aria-labelledby="profile-photo-label">
        <div className="reg-photo-preview">{(preview || savedUrl) && !previewFailed ? <img src={preview || savedUrl} alt={t("Profile photograph")} onError={() => setPreviewFailed(true)}/> : <UserRound size={32} strokeWidth={1.5}/>}</div>
        <div className="reg-photo-copy"><h3 id="profile-photo-label">{t("Profile photograph ")}<span>{t("Optional")}</span></h3>
            <p>{t("A clear photo helps employers recognise you.")}</p>
            <small>{hasPhoto ? `${name || 'Your profile photo'}${candidateId ? ` · ${candidateId}` : ''}` : t("JPG, PNG or WebP · up to 3 MB")}</small>
        </div>
        <div className="reg-photo-actions">
            <button type="button" className="btn ghost" aria-describedby="profile-photo-help" disabled={saving || reading} onClick={() => input.current?.click()}><Camera size={17}/>{reading ? t("Reading photo...") : saving ? t("Saving photo...") : hasPhoto ? t("Change photo") : t("Add photo")}</button>
            {hasPhoto && <button type="button" className="btn ghost reg-photo-remove" disabled={saving || reading} onClick={() => {onChange(null); onError(undefined);}}><X size={15}/>{t("Remove")}</button>}
        </div>
        <input ref={input} className="reg-photo-input" type="file" aria-label={t("Upload profile photograph")} accept="image/jpeg,image/png,image/webp" onChange={select} tabIndex={-1}/>
        <span id="profile-photo-help" className="reg-sr-only">{t("Choose a JPG, PNG or WebP image up to 3 MB.")}</span>
        {previewFailed && <small className="reg-error wide" role="alert">{t("Photo preview could not be loaded. Choose the photo again to replace it.")}</small>}
        {error && <small className="reg-error wide" role="alert">{error[0]}</small>}
    </section>;
}
