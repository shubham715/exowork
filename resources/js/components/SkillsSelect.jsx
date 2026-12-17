import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React, {useId} from 'react';
import Select from 'react-select';
import './skills-select.css';

const menuStyles = {menuPortal: base => ({...base, zIndex: 1100})};

export default function SkillsSelect({optional=false, options = [], value = [], onChange, error, loading = false, disabled = false, industry = ''}) {
    const {t} = useTranslation();
    const id = useId();
    const message = Array.isArray(error) ? error[0] : error;
    const choices = options.map(option => ({value: option.id, label: option.name}));
    return <div className={`wide candidate-skills-field ${message ? 'has-error' : ''}`}>
        <label htmlFor={id}>{t("Candidate skills ")}{!optional && <em>*</em>}</label>
        <Select inputId={id} instanceId={id} classNamePrefix="exo-skills" className="exo-skills"
            isMulti isSearchable options={choices} value={choices.filter(option => value.includes(option.value))}
            onChange={selected => onChange(selected.map(option => option.value))}
            isLoading={loading} isDisabled={loading || disabled} closeMenuOnSelect={false}
            placeholder={disabled ? t("Choose an industry first") : t("Search skills, then select")} maxMenuHeight={336}
            menuPlacement="auto" menuPosition="fixed" menuPortalTarget={typeof document !== 'undefined' ? document.body : undefined}
            styles={menuStyles} aria-required={!optional} aria-invalid={Boolean(message)} aria-describedby={`${id}-help`} aria-errormessage={message ? `${id}-error` : undefined}
            isOptionDisabled={() => value.length >= 20}
            noOptionsMessage={({inputValue}) => options.length ? (inputValue ? 'No matching skills. Try another search.' : 'All available skills selected.') : 'No skills are available yet. Please try again later.'}/>
        <small id={`${id}-help`}>{disabled ? t("Your skill options will appear after selecting an industry.") : optional ? t("Select any skills you’d like to share.") : `Select the ${industry && industry !== 'All industries' ? industry.toLowerCase() + ' ' : ''}skills you know. Choose more than one.`}</small>
        {message && <small id={`${id}-error`} className="reg-error" role="alert">{message}</small>}
    </div>;
}
