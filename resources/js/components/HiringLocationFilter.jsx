import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React, { useId, useMemo } from 'react';
import Select from 'react-select';
import { hiringLocationOptions, matchesSearchText } from '../features/jobLocations.mjs';
import './hiring-location-filter.css';

export default function HiringLocationFilter({ jobs, value, onChange }) {
    const {t} = useTranslation();
    const id = useId();
    const options = useMemo(() => hiringLocationOptions(jobs ?? []), [jobs]);

    return <div className="hiring-location-filter">
        <label htmlFor={id}>{t("Hiring locations")}</label>
        <Select inputId={id} instanceId={id} classNamePrefix="hiring-location-select"
            options={options} value={value} onChange={onChange} isMulti isSearchable
            isDisabled={!options.length} closeMenuOnSelect={false}
            filterOption={(option, input) => matchesSearchText(option.label, input)}
            placeholder={options.length ? t("Choose cities, districts or states") : t("No locations available")}
            noOptionsMessage={({ inputValue }) => inputValue ? 'No matching locations' : 'All locations selected'} />
    </div>;
}
