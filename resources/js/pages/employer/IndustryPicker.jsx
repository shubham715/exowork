import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Check, ChevronDown, Search, Factory, Truck, Store, Car, Monitor, Hotel, Wheat, Milk, Apple, Shirt, Footprints, HardHat, Building2, Wrench, Zap, Cpu, Sun, Fuel, Pickaxe, Anvil, FlaskConical, Armchair, Gem, Palette, Printer, Stethoscope, Pill, Scissors, GraduationCap, Landmark, ShieldCheck, Calculator, Code2, RadioTower, Headset, TrendingUp, Megaphone, Film, ShoppingCart, Bus, Plane, Ship, MapPin, Utensils, Shield, House, UsersRound, BriefcaseBusiness, Scale, HeartHandshake, Dumbbell, Recycle, Droplets, Microscope, DraftingCompass, Cog, CalendarDays, Fish, TrainFront, Package, ShoppingBag, Gamepad2, BookOpen, Trees, PawPrint, Database, Lock, BatteryCharging, Bike} from 'lucide-react';
import {Modal} from '../../components/UI.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import './industry-picker.css';

// Employers may also enter free text. Keep administrator labels and saved values intact.
const catalogue = [
    ['Manufacturing', Factory, 'factory production'],
    ['Logistics', Truck, 'warehouse supply chain'],
    ['Retail', Store, 'shop'],
    ['Automotive', Car, 'vehicle automobile'],
    ['IT-ITES', Monitor, 'information technology'],
    ['Hospitality', Hotel, 'hotel'],
    ['Agriculture', Wheat, 'farming'],
    ['Dairy and animal husbandry', Milk, 'livestock'],
    ['Food processing', Apple, 'fmcg'],
    ['Textiles and apparel', Shirt, 'garments fashion'],
    ['Leather and footwear', Footprints, 'shoes'],
    ['Construction', HardHat, 'civil'],
    ['Real estate', Building2, 'property'],
    ['Plumbing and sanitation', Wrench],
    ['Electrical and power', Zap],
    ['Electronics and hardware', Cpu, 'semiconductors'],
    ['Renewable energy', Sun, 'solar wind'],
    ['Oil and gas', Fuel, 'petroleum'],
    ['Mining and minerals', Pickaxe],
    ['Iron and steel', Anvil, 'metal'],
    ['Chemicals and fertilizers', FlaskConical],
    ['Plastics and rubber', Factory],
    ['Furniture and interiors', Armchair],
    ['Gems and jewellery', Gem, 'jewelry'],
    ['Handicrafts', Palette],
    ['Printing and packaging', Printer],
    ['Healthcare', Stethoscope, 'hospital medical nursing'],
    ['Pharmaceuticals', Pill, 'medicine'],
    ['Beauty and wellness', Scissors, 'salon spa'],
    ['Education and training', GraduationCap, 'school college edtech'],
    ['Banking and financial services', Landmark, 'finance fintech bfsi'],
    ['Insurance', ShieldCheck],
    ['Accounting and taxation', Calculator, 'audit'],
    ['Software and technology', Code2, 'IT saas web ai'],
    ['Telecommunications', RadioTower, 'telecom'],
    ['BPO and customer support', Headset, 'call center centre kpo'],
    ['Sales and business development', TrendingUp],
    ['Marketing and advertising', Megaphone, 'digital agency'],
    ['Media and entertainment', Film, 'film television'],
    ['E-commerce', ShoppingCart, 'ecommerce online'],
    ['Transport and driving', Bus],
    ['Aviation and airports', Plane, 'airline'],
    ['Shipping and maritime', Ship],
    ['Travel and tourism', MapPin],
    ['Restaurants and catering', Utensils, 'food beverage'],
    ['Security services', Shield, 'guard'],
    ['Facility management', Building2, 'housekeeping'],
    ['Domestic services', House],
    ['Human resources and recruitment', UsersRound, 'hr staffing'],
    ['Office administration', BriefcaseBusiness],
    ['Legal services', Scale, 'law'],
    ['Social and community services', HeartHandshake, 'ngo nonprofit'],
    ['Sports and fitness', Dumbbell, 'gym'],
    ['Environment and waste management', Recycle, 'recycling'],
    ['Water and utilities', Droplets],
    ['Government and public services', Landmark, 'psu'],
    ['Biotechnology and research', Microscope, 'science'],
    ['Architecture and design', DraftingCompass],
    ['Engineering services', Cog, 'mechanical'],
    ['Consulting', BriefcaseBusiness, 'consultancy'],
    ['Event management', CalendarDays, 'wedding'],
    ['Fisheries and aquaculture', Fish],
    ['Railways', TrainFront, 'metro'],
    ['Courier and delivery', Package],
    ['Consumer goods', ShoppingBag, 'fmcg'],
    ['Aerospace and defence', Shield, 'defense'],
    ['Gaming and animation', Gamepad2],
    ['Publishing', BookOpen],
    ['Forestry and paper', Trees],
    ['Veterinary and pet care', PawPrint],
    ['Data and cloud services', Database, 'analytics'],
    ['Cybersecurity', Lock],
    ['Electric vehicles and batteries', BatteryCharging, 'ev'],
    ['Bicycles and micromobility', Bike],
];
const normalize = text => text.trim().toLowerCase().replace(/[-\s&/]+/g, ' ');

export default function IndustryPicker({options = [], value = '', onChange, required, ...props}) {
    const {t, intlLocale} = useTranslation();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const search = useRef(null);
    useEffect(() => { if (open) search.current?.focus(); }, [open]);
    const choices = new Map(catalogue.map(row => [normalize(row[0]), row]));
    for (const {name, slug} of options) {
        if (!name || slug === 'all-industries' || normalize(name) === 'all industries') continue;
        const key = normalize(name);
        const [,Icon = Building2, aliases] = choices.get(key) || [];
        choices.set(key, [name, Icon, aliases]);
    }
    if (value && !choices.has(normalize(value))) choices.set(normalize(value), [value, Building2]);
    const Selected = choices.get(normalize(value))?.[1] || Building2;
    const term = normalize(query);
    const rank = name => [name,t(name)].some(label => normalize(label).startsWith(term)) ? 0 : 1;
    const results = open ? [...choices.values()].filter(([name,,aliases = '']) =>
        normalize(name+' '+t(name)+' '+aliases).includes(term)
    ).sort(([a],[b]) => rank(a)-rank(b) || t(a).localeCompare(t(b),intlLocale)) : [];
    function choose(name) {
        onChange({target:{name:'industry',value:name}});
        setOpen(false);
    }
    return <>
        <button {...props} type="button" className="industry-trigger" aria-haspopup="dialog" aria-expanded={open}
            aria-label={t('Industry / sector')+' · '+(value ? t(value) : t('Select industry'))}
            onClick={()=>{setQuery('');setOpen(true);}}>
            <Selected size={19}/><span>{value ? t(value) : t('Select industry')}</span><ChevronDown size={17}/>
        </button>
        {open && createPortal(<Modal open onClose={()=>setOpen(false)} className="industry-picker" title={t('Select industry')}>
            <label className="industry-search">{t('Search industries')}
                <input ref={search} type="search" maxLength={80} value={query} placeholder={t('Search or enter an industry')}
                    onChange={event=>setQuery(event.target.value)}
                    onKeyDown={event=>{if (event.key === "Enter" && term && !event.nativeEvent.isComposing) {event.preventDefault(); choose(results[0]?.[0] || query.trim());}}}/>
            </label>
            <div className="industry-options" key={term}>
                {results.map(([name, Icon]) => <button type="button" key={name} aria-pressed={name===value} onClick={()=>choose(name)}>
                    <Icon size={19}/>{t(name)}{name===value && <Check size={18}/>}
                </button>)}
                {term && !choices.has(term) && !results.some(([name])=>normalize(t(name))===term) &&
                    <button type="button" onClick={()=>choose(query.trim())}><Search size={18}/>{t('Use “{industry}”',{industry:query.trim()})}</button>}
            </div>
            {!required && value && <button type="button" className="btn ghost" onClick={()=>choose('')}>{t('Clear selection')}</button>}
        </Modal>,document.body)}
    </>;
}
