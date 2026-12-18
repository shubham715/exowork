import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {Save} from 'lucide-react';
import EducationDetails from '../../components/EducationDetails.jsx';
import {Modal} from '../../components/UI.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';

export function educationUpdate(form, options) {
    const selected = options.find(option => option.name === form.qualification);
    if (!selected) return null;
    return {section: 'education', qualification_option_id: selected.id, education_details: form.education_details ?? {}};
}

export function ProfileEducation({form, options, onChange}) {
    return <EducationDetails optional qualification={form.qualification} education={form.education_details ?? {}}
        options={options.map(option => option.name)}
        onChange={(qualification, education_details) => onChange({qualification, education_details})}/>;
}

export function ResumeEducationModal({profile, onClose, onSaved}) {
    const {t} = useTranslation();
    const [form, setForm] = useState(profile);
    const [options, setOptions] = useState(null);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        axios.get('/api/master-data', {signal: controller.signal})
            .then(({data}) => setOptions(data.qualifications))
            .catch(() => {if (!controller.signal.aborted) setError('Qualifications could not be loaded. Reopen Education to try again.');});
        return () => controller.abort();
    }, []);

    async function save() {
        const update = educationUpdate(form, options);
        if (!update) return setError('Select qualification');
        setSaving(true);
        try {
            const {data} = await axios.patch('/candidate-api/profile', update);
            onSaved(data.candidate);
        } catch (failure) {
            setError(Object.values(failure.response?.data?.errors || {}).flat()[0] || 'Profile changes could not be saved. Please try again.');
            setSaving(false);
        }
    }

    return <Modal open title={t('Education')} className="cv-manage-modal cv-education-modal" onClose={() => !saving && onClose()}
        sub={t('Changes update both your profile and your resume.')}
        footer={<>
            <button className="btn ghost" disabled={saving} onClick={onClose}>{t('Cancel')}</button>
            <button className="btn primary" disabled={saving || !options} onClick={save}><Save size={16}/>{t(saving ? 'Saving…' : 'Save changes')}</button>
        </>}>
        {error && <p role="alert" className="profile-error">{t(error)}</p>}
        {options ? <ProfileEducation form={form} options={options} onChange={next => {setForm(next); setError('');}}/>
            : !error && <p role="status">{t('Loading…')}</p>}
    </Modal>;
}
