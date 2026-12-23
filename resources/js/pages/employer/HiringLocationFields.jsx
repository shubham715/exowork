import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import React from 'react';
import { X } from 'lucide-react';
import SelectOther from '../../components/SelectOther.jsx';
import JobAddressInput from './JobAddressInput.jsx';
import { useEmployerDistricts } from './EmployerRegistration.jsx';

export const hiringLocationLabels = {
    state: 'State',
    district: 'City / district',
    location: 'Office address / location',
};

export default function HiringLocationFields({ place, index, states, busy, errors, onChange, onRemove }) {
    const {t} = useTranslation();
    const { districts, districtError } = useEmployerDistricts(states, place.state);

    return <fieldset className="employer-hiring-location" disabled={busy}>
        <legend>{t("Additional hiring location {number}",{number:index+1})}</legend>
        <div className="employer-hiring-location-fields">
            {Object.entries(hiringLocationLabels).map(([key, label]) => {
                const name = `hiring_locations.${index}.${key}`;
                const id = `job-${name}`;
                const options = key === 'state' ? states : districts;
                const controlProps = {
                    id,
                    value: place[key] ?? '',
                    'aria-invalid': !!errors[name],
                    'aria-describedby': errors[name] ? `${id}-error` : undefined,
                    onChange: event => onChange(key, event.target.value),
                };
                return <div className={`field-label ${key === 'location' ? 'wide' : ''}`} key={key}>
                    <label htmlFor={id}>{t(label)}<em className="employer-required"> *</em></label>
                    {key === 'location'
                        ? <JobAddressInput {...controlProps} disabled={busy} onChange={value=>onChange(key,value)}/>
                        : <SelectOther {...controlProps} name={key} aria-required="true" disabled={key === 'district' && !place.state}>
                            <option value="">{t("Select {label}",{label:t(label).toLowerCase()})}</option>
                            {options.map(option => <option value={option.name} key={option.name}>{option.name}</option>)}
                        </SelectOther>}
                    {errors[name] && <small id={`${id}-error`} className="employer-error" role="alert">{errors[name][0]}</small>}
                </div>;
            })}
        </div>
        {districtError && <small className="employer-error" role="alert">{districtError}</small>}
        <button className="btn ghost" type="button" onClick={onRemove} aria-label={t("Remove additional hiring location {number}",{number:index+1})}>
            <X size={16} aria-hidden="true" />{t("Remove location")}
        </button>
    </fieldset>;
}
