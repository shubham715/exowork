import React, {useState} from 'react';
import {Check, Plus, X, Pencil, MapPin} from 'lucide-react';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {Modal} from '../../components/UI.jsx';
import {WorkspaceAction} from '../../components/WorkspaceUI.jsx';
import {preferenceLabels} from '../../components/JobTerms.jsx';
import HiringLocationFields,{hiringLocationLabels} from './HiringLocationFields.jsx';
import {formatJobLocation} from '../../features/jobLocations.mjs';

const split = value => String(value || '').split(/[,\n]/).map(item=>item.trim()).filter(Boolean);
function Badges({options, selected, toggle, disabled, multiple=true}) {
    const {t} = useTranslation();
    return <div className="job-options">{options.map(option=>{
        const active = selected.includes(option);
        const Icon = active ? (multiple ? X : Check) : Plus;
        return <button key={option} type="button" disabled={disabled} aria-pressed={active}
            onClick={()=>toggle(option)}>{t(option)}{(multiple||active)&&<Icon size={12}/>}</button>;
    })}</div>;
}

export function Benefits({choices,value,busy,onChange}) {
    const {t} = useTranslation();
    const [open,setOpen] = useState(false);
    const [custom,setCustom] = useState('');
    const selected = split(value);
    const add = event=>{
        event.preventDefault();
        const combined = new Map([...choices,...selected].map(item=>[item.toLowerCase(),item]));
        const additions = split(custom).map(item=>combined.get(item.toLowerCase()) || item);
        onChange([...new Map([...selected,...additions].map(item=>[item.toLowerCase(),item])).values()].join(', '));
        setCustom('');
        setOpen(false);
    };
    return <div className="wide job-benefit-picker">
        <Badges options={[...new Set([...choices,...selected])]} selected={selected} disabled={busy}
            toggle={item=>onChange((selected.includes(item) ? selected.filter(x=>x!==item) : [...selected,item]).join(', '))}/>
        <button type="button" className="job-add-location" disabled={busy} onClick={()=>setOpen(true)}><Plus size={14}/>{t('Add other benefits')}</button>
        <Modal open={open} title={t('Add other benefits')} onClose={()=>setOpen(false)}
            footer={<><WorkspaceAction variant="secondary" onClick={()=>setOpen(false)}>{t('Cancel')}</WorkspaceAction>
                <WorkspaceAction form="job-benefit-form" type="submit" disabled={!split(custom).length}>{t('Add benefits')}</WorkspaceAction></>}>
            <form id="job-benefit-form" onSubmit={add}><label className="field-label">{t('Benefits separated by commas')}
                <input maxLength={500} value={custom} onChange={event=>setCustom(event.target.value)} placeholder={t('e.g. Childcare, gym membership')}/>
            </label></form>
        </Modal>
    </div>;
}

export function Locations({places,states,onChange,busy,errors}) {
    const {t} = useTranslation();
    const [draft,setDraft] = useState(null);
    const [issues,setIssues] = useState({});
    const edit = (index,place)=>{
        setIssues({});
        setDraft({index,place});
    };
    const save = event=>{
        event.preventDefault();
        const {place,index} = draft;
        const next = {};
        for (const [key,label] of Object.entries(hiringLocationLabels)) {
            if (!place[key]?.trim()) next['hiring_locations.'+index+'.'+key]=[t('{field} is required before publishing.',{field:t(label)})];
        }
        if (Object.keys(next).length) return setIssues(next);
        const updated = places.slice();
        updated[index]=place;
        onChange(updated);
        setDraft(null);
    };
    return <div className="wide job-places">
        {places.map((place,i)=><div key={place.id} className="job-place">
            <MapPin size={15}/><span>{formatJobLocation(place,true) || t('Additional hiring location {number}',{number:i+1})}</span>
            <button type="button" disabled={busy} onClick={()=>edit(i,place)}><Pencil size={13}/>{t('Edit')}</button>
            <button type="button" disabled={busy} onClick={()=>onChange(places.filter((_,n)=>n!==i))}><X size={14}/>{t('Remove')}</button>
            {Object.entries(errors).filter(([name])=>name.startsWith('hiring_locations.'+i+'.')).map(([name,msg])=>
                <small key={name} className="field-error">{msg[0]}</small>)}
        </div>)}
        <button type="button" className="job-add-location" disabled={busy}
            onClick={()=>edit(places.length,{id:(places.at(-1)?.id ?? -1)+1,state:'',district:'',location:''})}>
            <Plus size={15}/>{t('Add hiring location')}
        </button>
        {errors.hiring_locations && <small className="field-error">{errors.hiring_locations[0]}</small>}
        <Modal open={!!draft} title={draft?.index===places.length ? t('Add hiring location') : t('Edit hiring location')}
            onClose={()=>setDraft(null)} footer={<><WorkspaceAction variant="secondary" onClick={()=>setDraft(null)}>{t('Cancel')}</WorkspaceAction>
            <WorkspaceAction type="submit" form="job-location-form">{t('Save location')}</WorkspaceAction></>}>
            {draft && <form id="job-location-form" onSubmit={save}>
                <HiringLocationFields {...draft} states={states} busy={busy} errors={issues}
                    onChange={(key,value)=>{
                        setIssues({});
                        setDraft({...draft,place:{...draft.place,[key]:value,...(key==='state'?{district:''}:{})}});
                    }}/>
            </form>}
        </Modal>
    </div>;
}

export function Qualification({name,value,onChange,busy,master}) {
    const {t} = useTranslation();
    const options = name==='education'
        ? [...new Set(['No minimum qualification','10th pass','12th pass','ITI','Diploma','Graduate','Postgraduate',
            ...(master.qualifications || []).map(item=>item.name || item).filter(item=>typeof item==='string')])]
        : ['Fresher','Experienced','Fresher or experienced'];
    const [custom,setCustom] = useState(!!value && !options.includes(value));
    return <div id={'job-'+name} tabIndex={-1}>
        <Badges options={[...options,'Other']} selected={[custom?'Other':value]} disabled={busy} multiple={false}
            toggle={item=>{setCustom(item==='Other');onChange(item==='Other'?'':item);}}/>
        {custom && <input disabled={busy} value={value || ''} maxLength={255} aria-label={t('Other')}
            placeholder={name==='education' ? t('Enter qualification') : t('Enter experience requirement')}
            onChange={event=>onChange(event.target.value)}/>}
    </div>;
}

const categories = {industry:'Industry',degree:'Degree / specialization',gender:'Gender',age:'Age',distance:'Distance',
    languages:'Regional languages',assets:'Assets',skills:'Skills'};
const hints = {industry:'Search or enter industries',degree:'e.g. B.Com, mechanical engineering',distance:'e.g. 25',
    languages:'Enter languages separated by commas',assets:'e.g. Driving licence, laptop',skills:'e.g. Inventory tracking, Excel, team coordination'};
const names = rows => (rows || []).map(item=>item.name || item).filter(x=>typeof x==='string');

export function Requirements({form,set,master,busy,errors}) {
    const {t} = useTranslation();
    const values = form.requirements || {};
    const [open,setOpen] = useState(()=>Object.keys(categories).filter(key=>key==='skills' ? form.skills :
        key==='age' ? values.age_min || values.age_max : values[key]));
    const change = (key,value)=>key==='skills' ? set('skills',value) : set('requirements',{...values,[key]:value});
    const toggle = key=>{
        if (!open.includes(key)) return setOpen([...open,key]);
        setOpen(open.filter(item=>item!==key));
        if (key==='age') set('requirements',{...values,age_min:'',age_max:''});
        else change(key,'');
    };
    const industry = master.industries?.find(item=>item.name===form.industry);
    const suggestions = {
        industry:names(master.industries),
        degree:({
            ITI:['Electrician','Fitter','Welder','Machinist'],
            Diploma:['Mechanical','Electrical','Civil','Computer science'],
            Graduate:['B.A.','B.Com','B.Sc.','B.Tech','BBA','BCA'],
            Postgraduate:['M.A.','M.Com','M.Sc.','M.Tech','MBA','MCA'],
        })[form.education] || [],
        languages:[...new Set([...names(master.languages),'Hindi','English','Bengali','Gujarati','Kannada','Malayalam','Marathi','Odia','Punjabi','Tamil','Telugu','Assamese'])],
        assets:['Driving licence','Two-wheeler','Laptop','Smartphone','NISM certificate','DRA certificate'],
        skills:names(master.candidate_skills?.filter(skill=>!industry || skill.industry_ids?.some(id=>String(id)===String(industry.id)))),
    };
    const input = key=>{
        const value = (key==='skills' ? form.skills : values[key]) ?? '';
        const number = ['distance','age_min','age_max'].includes(key);
        const selected = split(String(value));
        const query = String(value).split(',').at(-1).trim().toLowerCase();
        const items = suggestions[key] || [];
        const searching = query && !items.some(item=>item.toLowerCase()===query);
        const choices = searching ? items.filter(item=>item.toLowerCase().includes(query)) : items;
        const error = errors[key==='skills' ? key : 'requirements.'+key];
        const id = 'job-'+(key==='skills' ? key : 'requirements.'+key);
        return <div className="field-label" key={key}>
            <label htmlFor={id}>{t(preferenceLabels[key] || 'Skills preference')}</label>
            {key==='gender' ? <Badges options={['Any','Female','Male']} selected={[value]} multiple={false} disabled={busy} toggle={v=>change(key,v)}/> :
                <input type={number?'number':'text'} id={id} min={number ? (key==='distance'?1:18) : undefined} max={number ? (key==='distance'?10000:100) : undefined}
                    maxLength={key==='skills'?3000:key==='degree'?500:1000} disabled={busy} value={value} placeholder={t(hints[key] || (key==='age_min'?'18':'60'))}
                    onChange={event=>change(key,event.target.value)}/>}
            {items.length>0 && <Badges options={[...new Set([...selected.filter(x=>items.includes(x)),...choices.slice(0,key==='languages'?15:8)])]}
                selected={selected} disabled={busy} toggle={item=>{
                    const keep = searching && !selected.includes(item) && item.toLowerCase().includes(query) ? selected.slice(0,-1) : selected;
                    change(key,(selected.includes(item)?selected.filter(x=>x!==item):[...keep,item]).join(', '));
                }}/>}
            {error && <small className="field-error">{t(error[0])}</small>}
        </div>;
    };
    return <div className="wide job-extras">
        <h4>{t('Additional requirements (optional)')}</h4>
        {suggestions.degree.length>0 && !open.includes('degree') && <small>{t('Choose Degree / specialization to add a trade or subject for {level}.',{level:t(form.education)})}</small>}
        <Badges options={Object.values(categories)} selected={open.map(key=>categories[key])} disabled={busy}
            toggle={label=>toggle(Object.keys(categories).find(key=>categories[key]===label))}/>
        {open.map(key=><div className="job-extra" key={key}>
            {key==='age' ? <div className="job-age">{input('age_min')}{input('age_max')}</div> : input(key)}
            <button type="button" disabled={busy} aria-label={t('Remove {section}',{section:t(categories[key])})} onClick={()=>toggle(key)}><X size={15}/></button>
        </div>)}
    </div>;
}
