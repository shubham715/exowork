import React, {useEffect, useId, useState} from 'react';
import {MapPin} from 'lucide-react';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {hasGoogleMaps, loadMaps} from '../../features/googleMaps.js';

export default function JobAddressInput({value, onChange, disabled, ...props}) {
    const {t} = useTranslation();
    const listId = useId();
    const [search, setSearch] = useState('');
    const [results, setResults] = useState(null);
    const [active, setActive] = useState(-1);
    const query = hasGoogleMaps && !disabled && value === search ? search.trim() : '';
    const ready = query.length >= 3 && results?.query === query;
    const options = ready ? results.options : [];
    const open = options.length > 0;

    useEffect(() => {
        if (query.length < 3) return;
        let cancelled = false;
        const timer = setTimeout(async () => {
            try {
                const maps = await loadMaps();
                const {AutocompleteSuggestion} = await maps.importLibrary('places');
                if (cancelled) return;
                const {suggestions} = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
                    input: query, includedRegionCodes: ['in'], language: 'en',
                });
                if (cancelled) return;
                const options = suggestions.map(item=>item.placePrediction?.text?.toString())
                    .filter(text=>text && text.length <= 255);
                setResults({query, options});
            } catch {
                if (!cancelled) setResults({query, options:[], failed:true});
            }
        }, 250);
        return () => {cancelled = true; clearTimeout(timer);};
    }, [query]);

    const close = () => {
        setSearch('');
        setActive(-1);
        setResults(null);
    };
    const select = text => {
        close();
        onChange(text);
    };
    const handleKey = event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape') return close();
        if (!open) return;
        if (event.key === 'Enter' && active >= 0) {
            event.preventDefault();
            select(options[active]);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setActive(event.key === 'ArrowDown' ? (active+1)%options.length :
                active <= 0 ? options.length-1 : active-1);
        }
    };
    return <div className="job-address">
        <input {...props} type="text" disabled={disabled} value={value} maxLength={255}
            autoComplete="off" placeholder={t("Search for a building, street or area")}
            role="combobox" aria-autocomplete="list" aria-expanded={open} aria-required="true"
            aria-controls={open ? listId : undefined}
            aria-activedescendant={open && active >= 0 ? listId+'-'+active : undefined}
            onKeyDown={handleKey} onBlur={close}
            onChange={event=>{
                setActive(-1);
                setSearch(event.target.value);
                onChange(event.target.value);
            }}/>
        {open && <div className="job-address-menu">
            <ul id={listId} role="listbox" aria-label={t("Address suggestions")}>
                {options.map((text,index)=><li key={index} id={listId+'-'+index}
                    role="option" aria-selected={index===active}
                    onMouseDown={event=>event.preventDefault()} onClick={()=>select(text)}>
                    <MapPin size={16} aria-hidden="true"/>{text}
                </li>)}
            </ul>
            <div translate="no">Google Maps</div>
        </div>}
        {ready && !open && <small role="status">{results.failed ?
            t("Address search is unavailable. You can type the address manually.") :
            t("No matching addresses. You can keep typing or use the address as entered.")}</small>}
    </div>;
}
