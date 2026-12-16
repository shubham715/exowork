import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import Select, { components } from 'react-select';
import { districtForGooglePlace, stateForGooglePlace } from '../../features/candidateDistricts.mjs';
import { hasGoogleMaps, loadMaps } from '../../features/googleMaps.js';
import { matchesSearchText } from '../../features/jobLocations.mjs';

const selectionLimit = 20;
const districtOption = (place) => ({
    place,
    value: JSON.stringify([place.state.toLowerCase(), place.district?.toLowerCase() ?? null]),
    label: [place.district, place.state].filter(Boolean).join(', '),
});
const stateOption = state => districtOption({ state, district: null });

function LocationMenu(props) {
    return <components.Menu {...props}>
        {props.children}
        {!!props.options[0]?.prediction && <div className="browse-location-attribution" translate="no">Google Maps</div>}
    </components.Menu>;
}

export default function CandidateLocationFilter({ districts, states, value, onChange, disabled }) {
    const {t} = useTranslation();
    const id = useId();
    const [input, setInput] = useState('');
    const [remote, setRemote] = useState(null);
    const [resolving, setResolving] = useState(false);
    const [message, setMessage] = useState('');
    const session = useRef(null);
    const mounted = useRef(false);
    const latest = useRef(null);
    latest.current = { districts, states, value, onChange, disabled };

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    const query = input.trim();
    const selected = value.map(districtOption);
    const groups = useMemo(() => [
        { label: 'States', options: states.map(stateOption) },
        { label: 'Districts', options: districts.map(districtOption) },
    ], [districts, states]);
    const options = groups.map(group => ({
        ...group,
        options: group.options.filter(option => matchesSearchText(option.label, query)),
    })).filter(group => group.options.length);
    const limitReached = selected.length >= selectionLimit;
    const searchPlaces = hasGoogleMaps && !disabled && !resolving && !limitReached && query.length >= 3 && !options.length;
    const predictions = searchPlaces && remote?.query === query ? remote.options : [];

    useEffect(() => {
        if (!searchPlaces) return;
        let active = true;
        const timer = setTimeout(async () => {
            try {
                const maps = await loadMaps();
                const { AutocompleteSuggestion, AutocompleteSessionToken } = await maps.importLibrary('places');
                if (!active) return;
                session.current ??= new AutocompleteSessionToken();
                const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
                    input: query, includedRegionCodes: ['in'], includedPrimaryTypes: ['(regions)'],
                    language: 'en', sessionToken: session.current,
                });
                if (active) setRemote({
                    query,
                    options: suggestions.flatMap(({ placePrediction }) => placePrediction ? [{
                        value: placePrediction.placeId,
                        label: placePrediction.text.toString(),
                        prediction: placePrediction,
                    }] : []),
                });
            } catch {
                if (active) setRemote({ query, options: [] });
            }
        }, 250);
        return () => { active = false; clearTimeout(timer); };
    }, [query, searchPlaces]);

    async function change(next, action) {
        const prediction = action.option?.prediction;
        setMessage('');
        if (!prediction) {
            onChange(next.map(option => option.place));
            return;
        }
        session.current = null;
        setResolving(true);
        try {
            const place = prediction.toPlace();
            await place.fetchFields({ fields: ['addressComponents'] });
            if (!mounted.current || latest.current.disabled) return;
            const current = latest.current;
            const parts = place.addressComponents ?? [];
            const state = prediction.types?.includes('administrative_area_level_1') && stateForGooglePlace(parts, current.states);
            const district = state ? null : districtForGooglePlace(parts, current.districts);
            if (!state && !district) {
                setMessage('No candidates in that location.');
                return;
            }
            const option = state ? stateOption(state) : districtOption(district);
            if (!current.value.some(item => districtOption(item).value === option.value)) {
                current.onChange([...current.value, option.place]);
            }
        } catch {
            if (mounted.current) setMessage('Could not find that location. Try a district or state.');
        } finally {
            if (mounted.current) setResolving(false);
        }
    }

    return <div className="browse-location">
        <label htmlFor={id}>{t("City, district or state")}</label>
        <Select inputId={id} instanceId={id} unstyled classNamePrefix="browse-location-select"
            components={{ Menu: LocationMenu, IndicatorSeparator: null }}
            value={selected} options={options.length ? options : predictions} onChange={change}
            filterOption={null} isMulti isSearchable closeMenuOnSelect={false} blurInputOnSelect={false}
            isDisabled={disabled || resolving} isLoading={resolving || (searchPlaces && remote?.query !== query)}
            isOptionDisabled={() => limitReached} maxMenuHeight={240} menuPlacement="auto"
            inputValue={input} onInputChange={(next, action) => {
                if (action.action === 'input-change') setMessage('');
                setInput(next);
                setRemote(null);
            }}
            onMenuClose={() => { session.current = null; }}
            placeholder={selected.length ? 'Add location' : 'Search locations'}
            loadingMessage={() => 'Finding locations…'}
            noOptionsMessage={() => query ? 'No matching locations' : 'No more locations'}/>
        {(message || limitReached) && <small className="browse-location-note" role="status">{message || 'Up to 20 locations'}</small>}
    </div>;
}
