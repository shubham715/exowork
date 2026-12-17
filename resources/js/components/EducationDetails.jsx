import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React from 'react';
import RegistrationSelect from './RegistrationSelect.jsx';
import {educationFields, specializationOptions} from '../features/auth/education.mjs';

export default function EducationDetails({optional=false, qualification, education = {}, options, onChange, errors = {}}) {
    const {t} = useTranslation();
    const change = (key, value) => onChange(qualification, {...education, [key]: value, ...(key === 'course' ? {specialization: ''} : {})});
    const fields = educationFields(qualification);
    const isDate = field => ['completionMonth', 'completionYear'].includes(field.key);
    const renderField = field => {
            const error = errors[`education.${field.key}`];
            const suggestions = field.key === 'specialization' ? specializationOptions(education.course) : [];
            const choices = field.options || (suggestions.length ? suggestions : null);
            return choices ? <RegistrationSelect key={field.key} name={`education-${field.key}`} label={t(field.label)} required={!optional && Boolean(field.required)} value={education[field.key] || ''} onChange={value => change(field.key, value)} options={choices} allowOther={!['completionMonth', 'completionYear'].includes(field.key)} error={error}/> : <label key={field.key} className={`reg-field form-label ${error ? 'has-error' : ''}`}><span>{t(field.label)}{!optional && field.required && <em>*</em>}</span><input disabled={field.key === 'specialization' && !education.course} name={`education-${field.key}`} value={education[field.key] || ''} maxLength={200} placeholder={field.key === 'specialization' && !education.course ? t("Choose a degree or course first") : t('Enter {label}', {label: t(field.label).toLowerCase()})} onChange={event => change(field.key, event.target.value)}/>{error && <small className="reg-error">{t(error[0])}</small>}</label>;
    };
    return <section className="reg-education wide" aria-labelledby="education-title">
        <fieldset className="reg-education-levels" aria-invalid={Boolean(errors.qualification)}>
            <legend id="education-title">{t("Highest education ")}{!optional && <em>*</em>}</legend>
            <div>{options.map(option => <label key={option}>
                <input type="radio" name="qualification" value={option} checked={qualification === option} onChange={() => onChange(option, {})}/>
                <span>{t(option)}</span>
            </label>)}</div>
            {errors.qualification && <small className="reg-error">{t(errors.qualification[0])}</small>}
        </fieldset>
        {qualification && <><p className="reg-education-hint">{t("Add your education details once. We’ll include them in your resume.")}</p><div className="reg-education-grid">{fields.filter(field => !isDate(field)).map(renderField)}<fieldset className="reg-education-dates"><legend>{t("Completion date (or expected)")}</legend><div>{fields.filter(isDate).map(field => renderField({...field, label: field.key === 'completionMonth' ? 'Month' : 'Year'}))}</div></fieldset></div></>}
    </section>;
}
