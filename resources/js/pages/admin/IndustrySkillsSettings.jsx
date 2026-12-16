import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React, {useEffect, useMemo, useState} from 'react';
import axios from 'axios';
import {BriefcaseBusiness, Search, Plus, Pencil, Save, Check, ArrowRight} from 'lucide-react';
import {Modal} from '../../components/UI.jsx';
import {useToast} from '../../App';

import {splitSkills} from './industry-skills-utils.mjs';

export default function IndustrySkillsSettings({onManageIndustries}) {
    const {t} = useTranslation();
    const toast = useToast();
    const [industries, setIndustries] = useState([]), [loading, setLoading] = useState(true);
    const [query, setQuery] = useState(''), [selected, setSelected] = useState(null), [text, setText] = useState('');
    const [busy, setBusy] = useState(false), [error, setError] = useState(''), [saveError, setSaveError] = useState('');
    const skills = useMemo(() => splitSkills(text), [text]);
    const filtered = industries.filter(industry => `${industry.name} ${industry.skills.map(skill => skill.name).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
    async function load() {
        setError('');
        try { const {data} = await axios.get('/admin-api/industry-skills'); setIndustries(data.industries); }
        catch { setError('Could not load industry skills. Please retry.'); }
        finally { setLoading(false); }
    }
    useEffect(() => { load(); }, []);
    const open = industry => { setSelected(industry); setText(industry.skills.map(skill => skill.name).join(', ')); setSaveError(''); };
    async function save() {
        if (skills.length > 100 || skills.some(skill => skill.length > 80)) { setSaveError('Use up to 100 skills, with a maximum of 80 characters each.'); return; }
        setBusy(true); setSaveError('');
        try {
            await axios.put(`/admin-api/industry-skills/${selected.id}`, {skills: text}, {headers: {'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content}});
            setIndustries(current => current.map(industry => industry.id === selected.id ? {...industry, skills: skills.map((name, id) => ({id, name, is_active:true}))} : industry));
            setSelected(null); toast('Candidate skills saved');
        } catch (error) { setSaveError(Object.values(error.response?.data?.errors || {}).flat().join(' ') || error.response?.data?.message || 'Could not save these skills. Please retry.'); }
        finally { setBusy(false); }
    }
    return <div className="industry-skills-settings">
        <div className="industry-skills-head"><div><span className="settings-section-label">REGISTRATION DROPDOWNS</span><h3>{t("Candidate skills")}</h3><p>Set the skills candidates can choose for each industry.</p></div><button type="button" className="btn ghost" onClick={onManageIndustries}>Manage industries<ArrowRight size={16}/></button></div>
        <div className="industry-skills-toolbar"><label><Search size={17}/><input aria-label="Search industries and skills" placeholder="Search an industry or skill" value={query} onChange={e => setQuery(e.target.value)}/></label><span>{filtered.length}{t(" industries")}</span></div>
        {error && <div className="master-settings-error" role="alert">{error}<button type="button" className="btn ghost" onClick={load}>{t("Retry")}</button></div>}
        <div className="industry-skills-list">
            <div className="industry-skills-columns"><span>{t("Industry")}</span><span>Available candidate skills</span><span>Manage</span></div>
            {loading ? <LoadingSkeleton label="Loading industries..."/> : filtered.length ? filtered.map(industry => <article key={industry.id} className="industry-skills-row">
                <div className="industry-skills-name"><span className="industry-type-icon"><BriefcaseBusiness size={19}/></span><div><h4>{industry.name}</h4><small>{industry.skills.length} skills{!industry.is_active && ' · Industry inactive'}</small></div></div>
                <div className="industry-skills-tags">{industry.skills.length ? <>{industry.skills.slice(0,4).map(skill => <span key={skill.id}>{skill.name}</span>)}{industry.skills.length > 4 && <small>+{industry.skills.length - 4} more</small>}</> : <p>No skills yet. Add the first skills for this industry.</p>}</div>
                <button type="button" className={`btn ${industry.skills.length ? 'ghost' : 'primary'}`} onClick={() => open(industry)}>{industry.skills.length ? <Pencil size={15}/> : <Plus size={16}/>}{industry.skills.length ? 'Edit skills' : 'Add skills'}</button>
            </article>) : <div className="master-empty"><Search size={24}/><strong>No industries found</strong><span>Try another search or add an industry.</span></div>}
        </div>
        <p className="industry-skills-footnote"><Check size={15}/>Candidates only see skills for their selected industry. Existing profiles keep their saved skills.</p>
        <Modal open={Boolean(selected)} onClose={() => {if (!busy) setSelected(null);}} title={`${selected?.name || ''} skills`} sub="Add all relevant candidate skills in one go." className="industry-skills-modal"
            footer={<><button type="button" className="btn ghost" disabled={busy} onClick={() => setSelected(null)}>{t("Cancel")}</button><button type="button" className="btn primary" disabled={busy} onClick={save}><Save size={16}/>{busy ? t("Saving...") : 'Save skills'}</button></>}>
            <label className="field-label">{t("Candidate skills")}<textarea value={text} onChange={e => setText(e.target.value)} rows="5" maxLength={20000} placeholder="Machine operation, Quality inspection, Welding, Packing" disabled={busy}/></label>
            <p className="industry-skills-input-help">Separate skills with commas or put each one on a new line. Remove a name to stop offering it in this industry.</p>
            <div className="industry-skills-preview"><div><strong>Skill preview</strong><span>{skills.length} / 100</span></div><div className="industry-skills-tags">{skills.length ? skills.map(skill => <span key={skill.toLowerCase()}>{skill}</span>) : <p>Your skills will appear here as you type.</p>}</div></div>
            {saveError && <p className="master-settings-error" role="alert">{saveError}</p>}
        </Modal>
    </div>;
}
