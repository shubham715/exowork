import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React, {useId} from 'react';
import {UserRound, Check} from 'lucide-react';

function GenderSymbol({female = false, ...props}) {return <svg {...props} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{female ? <><circle cx="12" cy="8" r="5"/><path d="M12 13v8m-3-3h6"/></> : <><circle cx="9" cy="15" r="6"/><path d="m13.5 10.5 7-7M15 3h6v6"/></>}</svg>}
const Mars = props => <GenderSymbol {...props}/>;
const Venus = props => <GenderSymbol {...props} female/>;

const options = [['Male', Mars], ['Female', Venus], ['Other', UserRound]];

export default function GenderOptions({optional=false, value, onChange, error}) {
    const {t} = useTranslation();
    const id = useId();
    const message = Array.isArray(error) ? error[0] : error;
    return <fieldset className={`reg-gender ${message ? 'has-error' : ''}`} aria-describedby={message ? `${id}-error` : undefined} aria-invalid={Boolean(message)}>
        <legend>{t("Gender ")}{!optional && <em>*</em>}</legend>
        <div className="reg-gender-options">
            {options.map(([label, Icon]) => <label key={label} className={`reg-gender-option ${value === label ? 'is-selected' : ''}`}>
                <input type="radio" name="gender" value={label} checked={value === label} onChange={() => onChange(label)} required={!optional}/>
                <span className="reg-gender-content"><Icon aria-hidden="true"/><span>{t(label)}</span><span className="reg-gender-check" aria-hidden="true">{value === label && <Check/>}</span></span>
            </label>)}
        </div>
        {value === 'Prefer not to say' && <small>{t("Your saved choice: Prefer not to say")}</small>}
        {message && <small id={`${id}-error`} className="reg-error" role="alert">{t(message)}</small>}
    </fieldset>;
}
