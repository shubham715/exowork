import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import IndustrySkillsSettings from './IndustrySkillsSettings.jsx';
import React, {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import axios from 'axios';
import {Plus, Search, Pencil, Save, X, ListFilter, RotateCw} from 'lucide-react';
import {useToast} from '../../App';

const datasets = [['qualification','Qualifications'],['skill','Candidate skills'],['state','States'],['district','Districts'],['experience_level','Experience levels'],['industry','Industries'],['language','Languages']];
const blank = {name:'', state_id:'', sort_order:0};
const csrf = () => ({'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content});
const errorText = error => Object.values(error.response?.data?.errors || {}).flat().join(' ') || error.response?.data?.message || 'Could not save your changes. Please retry.';

export default function MasterDataSettings() {
    const {t} = useTranslation();
    const [params, setParams] = useSearchParams();
    const type = datasets.some(([key]) => key === params.get('dataset')) ? params.get('dataset') : 'qualification';
    const label = datasets.find(([key]) => key === type)[1];
    const toast = useToast();
    const [records, setRecords] = useState({options:[],states:[],districts:[]});
    const [form, setForm] = useState(blank), [edit, setEdit] = useState(null);
    const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const [search, setSearch] = useState(''), [state, setState] = useState(''), [status, setStatus] = useState('all'), [page, setPage] = useState(1);
    async function refresh() {
        try { const {data} = await axios.get('/admin-api/master-data'); setRecords(data); }
        catch (error) { setError(errorText(error)); throw error; }
        finally { setLoading(false); }
    }
    useEffect(() => { refresh().catch(() => {}); }, []);
    useEffect(() => { setPage(1); setEdit(null); }, [type, search, state, status]);
    const items = useMemo(() => {
        const source = type === 'state' ? records.states : type === 'district' ? records.districts : records.options.filter(item => item.type === type);
        return source.filter(item => item.name.toLowerCase().includes(search.toLowerCase().trim()) &&
            (type !== 'district' || !state || String(item.state_id) === state) &&
            (status === 'all' || Boolean(item.is_active) === (status === 'active')));
    }, [records, type, search, state, status]);
    const pageCount = Math.max(1, Math.ceil(items.length / 25));
    const currentPage = Math.min(page, pageCount);
    const visible = items.slice((currentPage - 1) * 25, currentPage * 25);
    const changeType = value => {
        const next = new URLSearchParams(params); next.set('dataset', value); setParams(next);
        setForm(blank); setSearch(''); setState(''); setStatus('all'); setError('');
    };
    async function save(event) {
        event.preventDefault(); setBusy(true); setError('');
        try {
            await axios.post(`/admin-api/master-data/${type}`, {name:form.name.trim(),sort_order:Number(form.sort_order),...(type === 'district' ? {state_id:Number(form.state_id)} : {})}, {headers:csrf()});
            setForm(blank); await refresh(); toast('Dropdown option added');
        } catch (error) { setError(errorText(error)); } finally { setBusy(false); }
    }
    async function update(id, values) {
        setBusy(true); setError('');
        try { await axios.patch(`/admin-api/master-data/${type}/${id}`, values, {headers:csrf()}); setEdit(null); await refresh(); toast('Dropdown option updated'); }
        catch (error) { setError(errorText(error)); } finally { setBusy(false); }
    }
    const navigation=<nav className="dropdown-dataset-nav" aria-label="Dropdown datasets">{datasets.map(([key,title])=><button type="button" key={key} aria-current={type===key?'page':undefined} disabled={busy} onClick={()=>changeType(key)}>{title}</button>)}</nav>;
    if(type==='skill')return <section className="master-settings data-card">{navigation}<IndustrySkillsSettings onManageIndustries={()=>changeType('industry')}/></section>;
    return <section className="master-settings data-card">{navigation}
        <div className="master-settings-heading"><div><h3>{label}</h3><p>Manage the choices shown in registration and candidate profiles.</p></div>

        </div>
        {type === 'skill' && <p className="master-settings-note">Candidate skills appear as searchable suggestions in registration. Deactivating a skill removes it from new selections and preserves saved candidate profiles.</p>}
        <form className="master-settings-add" onSubmit={save}>
            <label className="field-label">{type === 'skill' ? 'Skill name' : 'Option name'}<input required maxLength={type === 'experience_level' ? 20 : type === 'language' ? 40 : ['qualification','industry'].includes(type) ? 60 : 80} value={form.name} placeholder={type === 'skill' ? 'For example, machine operation' : 'Enter an option name'} onChange={e => setForm({...form,name:e.target.value})}/></label>
            {type === 'district' && <label className="field-label">{t("State")}<select required value={form.state_id} onChange={e => setForm({...form,state_id:e.target.value})}><option value="">{t("Select state")}</option>{records.states.filter(item => item.is_active).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            <label className="field-label master-order">{t("Display order")}<input type="number" required min="0" max="65535" value={form.sort_order} onChange={e => setForm({...form,sort_order:e.target.value})}/></label>
            <button className="btn primary" disabled={busy || loading}><Plus size={16}/>{busy ? t("Saving...") : type === 'skill' ? 'Add skill' : 'Add option'}</button>
        </form>
        {error && <div className="master-settings-error" role="alert">{error}<button type="button" className="btn ghost" disabled={busy} onClick={() => {setError('');setLoading(true);refresh().catch(() => {});}}><RotateCw size={15}/>{t("Retry")}</button></div>}
        <div className="master-settings-filters">
            <label className="field-label master-search">{t("Search ")}{label.toLowerCase()}<div><Search size={16}/><input placeholder="Search by name" value={search} onChange={e => setSearch(e.target.value)}/></div></label>
            {type === 'district' && <label className="field-label">Filter state<select value={state} onChange={e => setState(e.target.value)}><option value="">{t("All states")}</option>{records.states.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            <label className="field-label">{t("Status")}<select value={status} onChange={e => setStatus(e.target.value)}><option value="all">{t("All statuses")}</option><option value="active">{t("Active")}</option><option value="inactive">{t("Inactive")}</option></select></label>
            <span className="master-result-count">{items.length} {items.length === 1 ? 'option' : 'options'}</span>
        </div>
        <div className="data-table master-settings-table"><table><thead><tr><th>{t("Name")}</th>{type === 'district' && <th>{t("State")}</th>}<th>{t("Display order")}</th><th>{t("Status")}</th><th>{t("Actions")}</th></tr></thead><tbody>
            {loading ? <tr><td colSpan={type === 'district' ? 5 : 4}><LoadingSkeleton compact label="Loading dropdown options"/></td></tr> : visible.length ? visible.map(item => <tr key={item.id}>
                <td>{edit?.id === item.id ? <input aria-label={`Name for ${item.name}`} value={edit.name} maxLength="80" onChange={e => setEdit({...edit,name:e.target.value})}/> : <span className="master-option-name">{item.name}</span>}</td>
                {type === 'district' && <td>{records.states.find(state => state.id === item.state_id)?.name || 'Unknown state'}</td>}
                <td>{edit?.id === item.id ? <input aria-label={`Display order for ${item.name}`} type="number" min="0" max="65535" value={edit.sort_order} onChange={e => setEdit({...edit,sort_order:e.target.value})}/> : item.sort_order}</td>
                <td><span className={`status ${item.is_active ? 'active' : 'inactive'}`}>{item.is_active ? t("Active") : t("Inactive")}</span></td>
                <td><div className="master-row-actions">{edit?.id === item.id ? <><button type="button" className="btn ghost" disabled={busy || !edit.name.trim()} onClick={() => update(item.id,{name:edit.name.trim(),sort_order:Number(edit.sort_order)})}><Save size={15}/>{t("Save")}</button><button type="button" className="btn ghost" disabled={busy} onClick={() => setEdit(null)}><X size={15}/>{t("Cancel")}</button></> : <button type="button" className="btn ghost" disabled={busy} onClick={() => setEdit({id:item.id,name:item.name,sort_order:item.sort_order})}><Pencil size={15}/>{t("Edit")}</button>}
                    <button type="button" className="btn ghost" disabled={busy} onClick={() => update(item.id,{is_active:!Boolean(item.is_active)})}>{item.is_active ? t("Deactivate") : t("Activate")}</button>
                </div></td>
            </tr>) : <tr><td colSpan={type === 'district' ? 5 : 4}><div className="master-empty"><ListFilter size={24}/><strong>{t("No ")}{label.toLowerCase()} found</strong><span>{search || status !== 'all' ? t("Try another search or filter.") : 'Add an option above to make it available in forms.'}</span></div></td></tr>}
        </tbody></table></div>
        <div className="master-pagination"><span>{items.length ? `${(currentPage - 1) * 25 + 1}-${Math.min(currentPage * 25,items.length)} of ${items.length}` : '0 options'}</span><div><button className="btn ghost" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{t("Previous")}</button><span>{currentPage} / {pageCount}</span><button className="btn ghost" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>{t("Next")}</button></div></div>
    </section>;
}
