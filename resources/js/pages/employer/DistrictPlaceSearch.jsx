import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { districtForGooglePlace } from '../../features/candidateDistricts.mjs';
import { hasGoogleMaps, loadMaps } from '../../features/googleMaps.js';

export default function DistrictPlaceSearch({ districts, onSelect, disabled }) {
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState('');
    const host = useRef(null);
    const current = useRef(null);
    current.current = { districts, onSelect, disabled };

    useEffect(() => {
        if (!open) return;
        let active = true;
        let request = 0;
        let widget;
        const unavailable = () => {
            if (active) setStatus('Google Places is unavailable. Choose a district above.');
        };
        const select = async ({ placePrediction }) => {
            const id = ++request;
            setStatus('Finding the district…');
            try {
                const place = placePrediction.toPlace();
                await place.fetchFields({ fields: ['addressComponents'] });
                if (!active || id !== request) return;
                const match = districtForGooglePlace(place.addressComponents ?? [], current.current.districts);
                if (match && !current.current.disabled) {
                    current.current.onSelect(match);
                    setOpen(false);
                    setStatus('');
                } else {
                    setStatus(match ? 'Try again when the current action finishes.' : 'No district in this candidate pool matches that place.');
                }
            } catch {
                if (id === request) unavailable();
            }
        };
        loadMaps().then(async maps => {
            const { PlaceAutocompleteElement } = await maps.importLibrary('places');
            if (!active) return;
            widget = new PlaceAutocompleteElement({ includedRegionCodes: ['in'], requestedLanguage: 'en' });
            widget.setAttribute('aria-label', 'Search for a city or district on Google');
            widget.placeholder = 'City or district';
            widget.addEventListener('gmp-select', select);
            widget.addEventListener('gmp-error', unavailable);
            host.current.replaceChildren(widget);
            setStatus('');
        }).catch(unavailable);
        return () => {
            active = false;
            widget?.removeEventListener('gmp-select', select);
            widget?.removeEventListener('gmp-error', unavailable);
            widget?.remove();
        };
    }, [open]);

    if (!hasGoogleMaps || (!open && districts.length === 0)) return null;
    return <>
        <button type="button" className="btn ghost browse-google-trigger" aria-expanded={open}
            disabled={disabled} onClick={() => {
                setOpen(!open);
                setStatus(open ? '' : 'Loading Google Places…');
            }}><MapPin size={14} aria-hidden="true"/>{open ? 'Close Google search' : 'Search with Google'}</button>
        {open && <div ref={host} className="browse-google-search"/>}
        {open && status && <small role="status">{status}</small>}
    </>;
}
