import React, {useEffect, useId, useRef, useState} from 'react';
import {MapPin, LocateFixed, LoaderCircle} from 'lucide-react';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {hasGoogleMaps, loadMaps} from '../../features/googleMaps.js';

export default function JobAddressInput({value, onChange, disabled, ...props}) {
    const {t} = useTranslation();
    const listId = useId();
    const [search, setSearch] = useState('');
    const [results, setResults] = useState(null);
    const [active, setActive] = useState(-1);
    const [focused,setFocused] = useState(false);
    const [locating,setLocating] = useState(false);
    const [problem,setProblem] = useState('');
    const request = useRef(0);
    useEffect(()=>()=>{request.current++;},[]);
    const container = useRef(null);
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
        request.current++;
        setLocating(false);
        setFocused(false);
        setSearch('');
        setActive(-1);
        setResults(null);
    };
    // Dismiss after the outside click so collapsing suggestions cannot move its target mid-click.
    useEffect(()=>{
        if (!focused) return;
        const dismiss = event=>{
            if (!container.current?.contains(event.target)) close();
        };
        document.addEventListener('click',dismiss);
        return ()=>document.removeEventListener('click',dismiss);
    },[focused]);
    const select = text => {
        close();
        onChange(text);
    };
    const locate = async () => {
        const token = ++request.current;
        setLocating(true);
        setSearch('');
        setProblem('');
        try {
            if (!navigator.geolocation || !hasGoogleMaps) throw new Error();
            const position = await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,
                {enableHighAccuracy:true,timeout:15000,maximumAge:60000}));
            if (request.current!==token) return;
            const maps = await loadMaps();
            const {Geocoder} = await maps.importLibrary('geocoding');
            const {results} = await new Geocoder().geocode({location:{lat:position.coords.latitude,lng:position.coords.longitude}});
            const address = results.find(item=>item.formatted_address && item.formatted_address.length<=255)?.formatted_address;
            if (!address) throw new Error();
            if (request.current===token) select(address);
        } catch (error) {
            if (request.current===token) {
                setLocating(false);
                setProblem(error.code===1 ? 'Location access was declined. You can search or enter your city instead.' :
                    'Could not find your address. Search or enter it manually.');
            }
        }
    };
    const handleKey = event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape' && focused) {event.stopPropagation(); return close();}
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
    return <div className="job-address" ref={container} onKeyDown={event=>{
        if(event.key==='Tab') requestAnimationFrame(()=>{
            if(!container.current?.contains(document.activeElement)) close();
        });
    }}>
        <input {...props} type="text" disabled={disabled} value={value} maxLength={255}
            autoComplete="off" placeholder={t("Search for a building, street or area")}
            role="combobox" aria-autocomplete="list" aria-expanded={open} aria-required="true"
            aria-controls={open ? listId : undefined}
            aria-activedescendant={open && active >= 0 ? listId+'-'+active : undefined}
            onKeyDown={handleKey} onFocus={()=>setFocused(true)} onClick={()=>setFocused(true)}
            onChange={event=>{
                setActive(-1);
                request.current++;
                setFocused(true);
                setProblem('');
                setLocating(false);
                setSearch(event.target.value);
                setResults(null);
                onChange(event.target.value);
            }}/>
        {focused && !disabled && <div className="job-address-menu">
            <button type="button" className="job-add-location" onMouseDown={event=>event.preventDefault()}
                aria-disabled={locating} onClick={()=>{if (!locating) locate();}}>
                <LocateFixed size={15}/>{t('Use my current location')}
            </button>
            {(locating || (query.length>=3 && !ready)) && <small role="status" className="job-searching">
                <LoaderCircle size={15}/>{locating ? t('Finding your location…') : t('Searching addresses…')}
            </small>}
            {problem && <small role="alert">{t(problem)}</small>}
            {open && <>
            <ul id={listId} role="listbox" aria-label={t("Address suggestions")}>
                {options.map((text,index)=><li key={index} id={listId+'-'+index}
                    role="option" aria-selected={index===active}
                    onMouseDown={event=>event.preventDefault()} onClick={()=>select(text)}>
                    <MapPin size={16} aria-hidden="true"/>{text}
                </li>)}
            </ul>
            <div translate="no">Google Maps</div></>}
            {!hasGoogleMaps && !problem && <small>{t("Address search is unavailable. You can type the address manually.")}</small>}
        </div>}
        {ready && !open && <small role="status">{results.failed ?
            t("Address search is unavailable. You can type the address manually.") :
            t("No matching addresses. You can keep typing or use the address as entered.")}</small>}
    </div>;
}
