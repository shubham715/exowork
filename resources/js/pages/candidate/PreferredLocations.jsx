import React,{useEffect,useRef,useState} from 'react';
import axios from 'axios';
import Select from 'react-select';
import {X} from 'lucide-react';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {hasGoogleMaps,loadMaps} from '../../features/googleMaps.js';

const normalize=value=>value.toLowerCase().replace(/ district$/,'').replace(/[^a-z0-9]/g,'');
const option=value=>({value,label:value});

export default function PreferredLocations({value,onChange,disabled,state}) {
    const {t}=useTranslation();
    const host=useRef(null);
    const [options,setOptions]=useState(null);
    const [error,setError]=useState('');
    const [maps,setMaps]=useState(hasGoogleMaps);
    const [districtMode,setDistrictMode]=useState(false);
    const [message,setMessage]=useState('');
    const showMap=maps&&!districtMode&&!error;
    const current=useRef();
    current.current={value,onChange,disabled};

    useEffect(()=>{
        const controller=new AbortController();
        axios.get('/api/master-data/district-options',{signal:controller.signal})
            .then(({data})=>setOptions(data.districts.filter(d=>!state||d.state===state).map(d=>({...option(d.name+', '+d.state),...d}))))
            .catch(()=>{if(!controller.signal.aborted)setError('Could not load districts. Please refresh the page.');});
        return ()=>controller.abort();
    },[state]);

    useEffect(()=>{
        if (!options || !showMap) return;
        let active=true,widget;
        loadMaps().then(async api=>{
            const {PlaceAutocompleteElement}=await api.importLibrary('places');
            if (!active) return;
            widget=new PlaceAutocompleteElement({includedRegionCodes:['in'],requestedLanguage:'en'});
            widget.placeholder=t('Search for a city or area');
            widget.setAttribute('aria-label',widget.placeholder);
            widget.addEventListener('gmp-error',()=>{if(active)setMaps(false);});
            widget.addEventListener('gmp-select',async event=>{
                try {
                    const place=event.placePrediction.toPlace();
                    await place.fetchFields({fields:['addressComponents']});
                    if (!active || current.current.disabled) return;
                    const part=type=>place.addressComponents.find(c=>c.types.includes(type))?.longText||'';
                    const state=normalize(part('administrative_area_level_1'));
                    const districts=options.filter(d=>normalize(d.state)===state);
                    const match=['administrative_area_level_3','administrative_area_level_2','locality']
                        .map(type=>districts.find(d=>normalize(d.name)===normalize(part(type)))).find(Boolean);
                    if (!match) {setDistrictMode(true);setMessage('Choose the district for this location below.');return;}
                    const selected=current.current.value;
                    if (selected.length<10 && !selected.includes(match.value)) current.current.onChange([...selected,match.value]);
                    setMessage('');
                    widget.value='';
                } catch {if(active)setMaps(false);}
            });
            host.current.replaceChildren(widget);
        }).catch(()=>{if(active)setMaps(false);});
        return ()=>{active=false;widget?.remove();};
    },[options,showMap,t]);

    return <div className="wide preferred-places">
        <div className="place-search-label">
            <span>{t('Preferred job locations')}</span>
            {maps&&!error&&<button type="button" disabled={disabled} onClick={()=>{setMessage('');setDistrictMode(!districtMode);}}>
                {t(districtMode?'Search with Google Maps':'Choose from district list')}
            </button>}
        </div>
        <small>{t('Select up to 10 districts. Each selection includes the state.')}</small>
        {message&&<small role="status">{t(message)}</small>}
        {showMap?<div>
            <div ref={host} hidden={value.length>=10||disabled}/>
            <div className="selected-places">
                {value.map((item,index)=><button key={index} type="button" disabled={disabled}
                    aria-label={t('Remove {location}',{location:item})} onClick={()=>onChange(value.filter((_,i)=>i!==index))}>
                    {item}<X size={14} aria-hidden="true"/>
                </button>)}
            </div>
        </div>:<Select inputId="preferred-districts" aria-label={t('Preferred job locations')} classNamePrefix="reg-select" isMulti
            isLoading={!options&&!error} isDisabled={disabled||Boolean(error)}
            options={options||[]} value={value.map(option)} closeMenuOnSelect={false}
            placeholder={t('Search districts or states')} noOptionsMessage={()=>t('No matching options')}
            isOptionDisabled={()=>value.length>=10} onChange={items=>{setMessage('');onChange(items.map(item=>item.value));}}
            menuPortalTarget={document.body} menuPosition="fixed" menuPlacement="auto"
            styles={{menuPortal:base=>({...base,zIndex:1100})}}/>}
        {error&&<small role="alert">{t(error)}</small>}
    </div>;
}
