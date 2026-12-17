import React, {useId, useState} from 'react';
import Select from 'react-select';
import {useTranslation} from '../i18n/LocaleProvider.jsx';

export default function RegistrationSelect({name, label, value, onChange, options = [], error, disabled = false, allowOther = false, required = true, placeholder, loading = false}) {
    const {t} = useTranslation();
    const id = useId();
    const [manual, setManual] = useState(false);
    const custom = allowOther && (manual || Boolean(value && !options.includes(value)));
    const choices = options.filter(Boolean).map(value => ({value, label: t(value === '__other__' ? 'Other — enter manually' : value)}));
    if (allowOther) choices.push({value: '__manual__', label: t('Other — enter manually')});
    const message = Array.isArray(error) ? error[0] : error;
    return <div className={`form-label reg-field registration-select ${message ? 'has-error' : ''}`}>
        <label htmlFor={id}><span>{label}{required && <em>*</em>}</span></label>
        <Select inputId={id} instanceId={id} name={name} classNamePrefix="reg-select"
            options={choices} value={choices.find(option => option.value === (custom ? '__manual__' : value)) || null}
            onChange={option => {setManual(option.value === '__manual__'); onChange(option.value === '__manual__' ? '' : option.value);}}
            isLoading={loading} isOptionDisabled={option => Boolean(option.disabled)} isDisabled={disabled} isSearchable={choices.length > 8} placeholder={placeholder || t('Select {label}', {label: label.toLowerCase()})}
            maxMenuHeight={220} menuPlacement="auto" menuPosition="fixed" menuPortalTarget={typeof document !== 'undefined' ? document.body : undefined}
            styles={{control: (base, state) => ({...base, boxSizing: 'border-box', height: 42, minHeight: 42, padding: 0, borderRadius: 8, borderColor: state.isFocused ? '#315be8' : '#d0d5dd', boxShadow: state.isFocused ? '0 0 0 3px #315be81f' : '0 1px 2px #1018280a', fontSize: 14}), valueContainer: base => ({...base, padding: '2px 12px'}), input: base => ({...base, margin: 0, padding: 0}), indicatorsContainer: base => ({...base, height: 40}), dropdownIndicator: base => ({...base, padding: 8, color: '#667085'}), indicatorSeparator: () => ({display: 'none'}), menuPortal: base => ({...base, zIndex: 1100}), menu: base => ({...base, borderRadius: 8, border: '1px solid #e4e7ec', boxShadow: '0 8px 24px #1018281f', overflow: 'hidden'}), menuList: base => ({...base, padding: 4}), option: (base, state) => ({...base, font: "400 14px/1.4 'DM Sans', sans-serif", padding: '10px 12px', minHeight: 40, borderRadius: 6, background: state.isSelected ? '#315be8' : state.isFocused ? '#edf1ff' : '#fff', color: state.isSelected ? '#fff' : '#19243b', cursor: 'pointer', ':active': {background: '#edf1ff', color: '#19243b'}})}}
            aria-required={required} aria-invalid={Boolean(message)} aria-describedby={message ? `${id}-error` : undefined}
            noOptionsMessage={() => t('No matching options')}/>
        {custom && <input aria-label={t('Enter {label} manually', {label: label.toLowerCase()})} placeholder={t('Enter {label}', {label: label.toLowerCase()})} value={value} maxLength={80} required={required} disabled={disabled} onChange={event => onChange(event.target.value)}/>}
        {message && <small id={`${id}-error`} className="reg-error">{t(message)}</small>}
    </div>;
}
