import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import {ImpersonateButton} from '../../components/Impersonation.jsx';
import './center-admin.css';
import LocationFields from '../../components/LocationFields.jsx';
import EmployerOrganizations from './EmployerOrganizations.jsx';
import React,{useEffect,useMemo,useState}from'react';
import axios from'axios';
import {useLocation} from 'react-router-dom';
import{Building2,Plus,Download,MapPin,Users,Eye,Pencil,Search,SlidersHorizontal,RotateCcw,X,ChevronLeft,ChevronRight,ShieldCheck,Clock3,CheckCircle2,AlertTriangle,Edit3,RefreshCw}from'lucide-react';
import{PageHead,Status,Modal}from'../../components/UI';
import{useToast}from'../../App';

const blankCenter={training_partner_id:'',name:'',center_type:'Private',project_name:'',spoc_name:'',spoc_phone:'',spoc_email:'',website:'',state:'Rajasthan',district:'',city_block:'',address:'',pincode:'',nearby_railway_station:'',nearby_bus_stand:'',service_radius_km:'',sector:'',ssc_course:'',job_role:'',minimum_qualification:'',batch_duration_hours:'',batch_capacity:'',placement_commitment_percent:'',accreditations:[],infrastructure_evidence:[]};
const blankPartner={name:'',legal_name:'',pan:'',gst_udyam:'',email:'',phone:'',authorized_person:'',authorized_person_phone:'',state:'Rajasthan',district:'',address:''};
const csrf=()=>({'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content});
const label=s=>s?s[0].toUpperCase()+s.slice(1):'Pending';
const message=e=>e.response?.data?.message||Object.values(e.response?.data?.errors||{})[0]?.[0]||'Unable to save. Please check the details.';

export default function Organizations({type}){return type==='center'?<CenterOrganizations/>:<EmployerOrganizations/>}

function CenterOrganizations(){
  const {t,intlLocale} = useTranslation();
  const route=useLocation();
  const toast=useToast(),[data,setData]=useState({centers:[],partners:[],summary:{}}),[loading,setLoading]=useState(true),[error,setError]=useState(''),[q,setQ]=useState(''),[tab,setTab]=useState(new URLSearchParams(route.search).get('status')==='pending'?'Pending':'All'),[location,setLocation]=useState('All'),[sector,setSector]=useState('All'),[detail,setDetail]=useState(null),[form,setForm]=useState(null),[partnerForm,setPartnerForm]=useState(null),[review,setReview]=useState(null),[saving,setSaving]=useState(false);
  const load=async()=>{setLoading(true);setError('');try{setData((await axios.get('/admin-api/training-centers')).data)}catch(e){setError(e.response?.status===403?'Your account cannot view training centers.':'Training center data could not be loaded.')}finally{setLoading(false)}};
  useEffect(()=>{load()},[]);

  useEffect(()=>{setTab(new URLSearchParams(route.search).get('status')==='pending'?'Pending':'All');setQuery('');setPage(1);setQ('');setLocation('All');setSector('All');},[route.key]);
  useEffect(()=>{const id=new URLSearchParams(route.search).get('review');const center=data.centers.find(x=>String(x.id)===id);if(center){if(data.can_manage&&center.status==='pending')setReview({center,remarks:center.review_remarks||''});else setDetail(center);}},[route.search,data.centers]);
  const partnerId=new URLSearchParams(route.search).get('partner');
  const partner=data.partners.find(item=>String(item.id)===partnerId);
  const [closedPartner,setClosedPartner]=useState(null);
  const rows=useMemo(()=>data.centers.filter(x=>{const needle=q.toLowerCase();return(!needle||[x.name,x.code,x.partner_name,x.district,x.spoc_name,x.spoc_phone,x.spoc_email,x.job_role].some(v=>String(v||'').toLowerCase().includes(needle)))&&(tab==='All'||(tab==='Linked'?x.candidates>0:x.status===tab.toLowerCase()))&&(location==='All'||x.district===location)&&(sector==='All'||x.sector===sector)}),[data.centers,q,tab,location,sector]);
  const locations=[...new Set(data.centers.map(x=>x.district).filter(Boolean))].sort(),sectors=[...new Set(data.centers.map(x=>x.sector).filter(Boolean))].sort();
  const edit=x=>setForm({...blankCenter,...x,training_partner_id:String(x.training_partner_id),accreditations:x.accreditations||[],infrastructure_evidence:x.infrastructure_evidence||[]});
  const saveCenter=async e=>{e.preventDefault();setSaving(true);setError('');try{const payload={...form,training_partner_id:Number(form.training_partner_id),service_radius_km:Number(form.service_radius_km)||null,batch_duration_hours:Number(form.batch_duration_hours),batch_capacity:Number(form.batch_capacity),placement_commitment_percent:Number(form.placement_commitment_percent)};form.id?await axios.put(`/admin-api/training-centers/${form.id}`,payload,{headers:csrf()}):await axios.post('/admin-api/training-centers',payload,{headers:csrf()});const wasEdit=Boolean(form.id);setForm(null);await load();toast(wasEdit?'Center profile updated':'Center submitted for verification')}catch(e){setError(message(e))}finally{setSaving(false)}};
  const savePartner=async e=>{e.preventDefault();setSaving(true);setError('');try{const created=(await axios.post('/admin-api/training-partners',partnerForm,{headers:csrf()})).data.partner;setPartnerForm(null);setForm({...blankCenter,training_partner_id:String(created.id)});await load();toast('Training partner created. Add its first center.')}catch(e){setError(message(e))}finally{setSaving(false)}};
  const submitReview=async(status)=>{if(status==='rejected'&&!review.remarks.trim()){setError('Add a review remark before rejecting this center.');return}setSaving(true);setError('');try{await axios.patch(`/admin-api/training-centers/${review.center.id}/review`,{status,review_remarks:review.remarks},{headers:csrf()});setReview(null);setDetail(null);await load();window.dispatchEvent(new Event('admin-review-updated'));toast(status==='verified'?'Center verified successfully':'Center returned with review remarks')}catch(e){setError(message(e))}finally{setSaving(false)}};
  const exportCsv=()=>{const columns=['Code','Center','Partner','Status','District','Sector','Candidates','Batches','Joined'];const lines=[columns,...rows.map(x=>[x.code,x.name,x.partner_name,x.status,x.district,x.sector,x.candidates,x.batches,x.joined])].map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(','));const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}));a.download='training-centers.csv';a.click();URL.revokeObjectURL(a.href)};
  const [query,setQuery]=useState(''), [filtersOpen,setFiltersOpen]=useState(false);
  const [draft,setDraft]=useState({}), [page,setPage]=useState(1), [size,setSize]=useState(25);
  const pages=Math.max(1,Math.ceil(rows.length/size)), current=Math.min(page,pages), start=(current-1)*size;
  const number=value=>Number(value||0).toLocaleString(intlLocale);
  const dateFormat=useMemo(()=>new Intl.DateTimeFormat(intlLocale,{
    day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'
  }),[intlLocale]);
  const registeredOn=value=>{
    if(!value)return t('Not recorded');
    // The query builder returns UTC timestamps without a timezone suffix.
    const date=new Date(value.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}(?:\.\d+)?)$/,'$1T$2Z'));
    return Number.isNaN(date.getTime())?t('Not recorded'):dateFormat.format(date);
  };
  const filterCount=Number(location!=='All')+Number(sector!=='All');
  const reset=()=>{setQuery('');setQ('');setTab('All');setLocation('All');setSector('All');setPage(1)};
  const cards=[
    ['All',t('Training centers'),Building2,'all',data.centers.length],
    ['Pending',t('Awaiting review'),Clock3,'pending',data.summary.pending],
    ['Verified',t('Verified'),ShieldCheck,'verified',data.summary.verified],
    ['Rejected',t('Rejected'),AlertTriangle,'rejected',data.centers.filter(x=>x.status==='rejected').length],
    ['Linked',t('Linked candidates'),Users,'inactive',data.summary.candidates],
  ];
  return <div className="employer-admin center-admin">
    <PageHead title={t('Training centers')} sub={t('Onboard, verify and monitor every center in the training network.')}>
      <button className="btn ghost" disabled={loading} onClick={load}><RefreshCw/>{t('Refresh')}</button>
      <button className="btn ghost" disabled={loading||!rows.length} onClick={exportCsv}><Download/>{t('Export CSV')}</button>
      <button disabled={!data.can_manage} className="btn ghost" onClick={()=>setPartnerForm({...blankPartner})}><Building2/>{t('Add partner')}</button>
      <button disabled={!data.can_manage} className="btn primary" onClick={()=>setForm({...blankCenter})}><Plus/>{t('Add center')}</button>
    </PageHead>
    <div className="ea-summary">
      {cards.map(([key,title,Icon,tone,count])=><button key={key} className={`ea-summary-${tone} ${tab===key?'active':''}`}
        aria-pressed={tab===key} title={key==='Linked'?t('Show centers with linked candidates'):title}
        onClick={()=>{setTab(tab===key?'All':key);setPage(1)}}>
        <span className="ea-summary-icon"><Icon size={18}/></span><span className="ea-summary-label">{title}</span>
        <strong>{loading?'—':number(count)}</strong>
      </button>)}
    </div>
    <section className="ea-surface">
      <form className="ea-filters ea-toolbar" onSubmit={e=>{e.preventDefault();setQ(query.trim());setPage(1)}}>
        <label className="ea-search">{t('Search centers')}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Center name, code, partner, district or contact')}/></label>
        <button className="btn ghost"><Search/>{t('Search')}</button>
        <button type="button" className="btn ghost" aria-haspopup="dialog" onClick={()=>{setDraft({location,sector});setFiltersOpen(true)}}>
          <SlidersHorizontal/>{t('Filters')}{filterCount>0&&<span className="ea-filter-count">{filterCount}</span>}
        </button>
        <button type="button" className="btn ghost" onClick={reset}><RotateCcw/>{t('Reset')}</button>
      </form>
      {(q||filterCount>0)&&<div className="ca-filter-chips">
        {q&&<button onClick={()=>{setQ('');setQuery('');setPage(1)}}>{t('Search: ')}{q}<X size={12}/></button>}
        {location!=='All'&&<button onClick={()=>{setLocation('All');setPage(1)}}>{location}<X size={12}/></button>}
        {sector!=='All'&&<button onClick={()=>{setSector('All');setPage(1)}}>{sector}<X size={12}/></button>}
      </div>}
      <div className="ea-table-caption">
        <span>{t('Matching centers')} <b>{number(rows.length)}</b></span>
        <label>{t('Rows per page')}<select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}}>
          {[25,50,100].map(n=><option key={n}>{n}</option>)}
        </select></label>
      </div>
      {error&&!form&&!partnerForm&&!review?<div className="ea-empty" role="alert">{t(error)}<button className="btn ghost" onClick={load}>{t('Retry')}</button></div>
        :loading?<LoadingSkeleton label={t('Loading training network…')}/>
        :!rows.length?<div className="ea-empty"><Building2/><h2>{t('No centers found')}</h2>
          {data.centers.length>0&&<button className="btn ghost" onClick={reset}>{t('Reset filters')}</button>}</div>
        :<div className="data-table ea-table"><table>
          <thead><tr>{['Training center','Partner','Training','Status','Performance','Registered on','Actions'].map(title=><th key={title} scope="col">{t(title)}</th>)}</tr></thead>
          <tbody>{rows.slice(start,start+size).map(x=><tr key={x.id}>
            <td><div className="ca-person"><span className="ca-avatar"><Building2 size={18}/></span><div>
              <button className="table-record-link" onClick={()=>setDetail(x)}>{x.name}</button>
              <small>{x.code}</small><small><MapPin size={12}/>{[x.city_block||x.district,x.state].filter(Boolean).join(', ')||t('Location not provided')}</small>
            </div></div></td>
            <td><b>{x.partner_name||t('Independent center')}</b><small>{x.center_type||t('Center')}</small></td>
            <td><b>{x.sector||t('Sector not set')}</b><small>{x.job_role||t('Role not set')}</small></td>
            <td><Status tone={x.status}>{t(label(x.status))}</Status></td>
            <td className="ea-number">
              <b>{t('Candidates')} {number(x.candidates)}</b>
              <small>{t('Batches')} {number(x.batches)}</small>
              <small>{t('Joined')} {number(x.joined)}</small>
            </td>
            <td className="ea-date">{registeredOn(x.created_at)}</td>
            <td><div className="ea-row-actions">
              <ImpersonateButton type="center" id={x.id} name={x.name} disabled={x.status==='inactive'}/>
              <button className="table-row-action" aria-label={t('View {name}',{name:x.name})} title={t('View details')} onClick={()=>setDetail(x)}><Eye/></button>
              {data.can_manage&&<button className="table-row-action" aria-label={t('Edit {name}',{name:x.name})} title={t('Edit')} onClick={()=>edit(x)}><Pencil/></button>}
              {data.can_manage&&x.status==='pending'&&<button className="table-row-action" aria-label={t('Review {name}',{name:x.name})} title={t('Review')} onClick={()=>setReview({center:x,remarks:x.review_remarks||''})}><ShieldCheck/></button>}
            </div></td>
          </tr>)}</tbody>
        </table></div>}
      <footer className="ea-pagination">
        <span>{t('{start}–{end} of {total}',{start:number(rows.length?start+1:0),end:number(Math.min(start+size,rows.length)),total:number(rows.length)})}</span>
        <div><button className="btn ghost" disabled={loading||current<=1} onClick={()=>setPage(current-1)} aria-label={t('Previous page')}><ChevronLeft/></button>
          <span>{t('Page {page} of {pages}',{page:number(current),pages:number(pages)})}</span>
          <button className="btn ghost" disabled={loading||current>=pages} onClick={()=>setPage(current+1)} aria-label={t('Next page')}><ChevronRight/></button></div>
      </footer>
    </section>
    <Modal open={filtersOpen} onClose={()=>setFiltersOpen(false)} title={t('Filter centers')} className="ea-filter-sidebar ea-drawer-enter" footer={<>
      <button className="btn ghost" onClick={()=>setDraft({location:'All',sector:'All'})}><RotateCcw/>{t('Clear filters')}</button>
      <button className="btn primary" onClick={()=>{setLocation(draft.location);setSector(draft.sector);setPage(1);setFiltersOpen(false)}}><CheckCircle2/>{t('Apply filters')}</button>
    </>}>
      {[['location',t('District'),t('All locations'),locations],['sector',t('Sector'),t('All sectors'),sectors]].map(([key,title,all,options])=>
        <label className="field-label" key={key}>{title}<select value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}>
          <option value="All">{all}</option>{options.map(value=><option key={value}>{value}</option>)}
        </select></label>)}
    </Modal>
  <Modal open={!!partner&&closedPartner!==partnerId} onClose={()=>setClosedPartner(partnerId)} title={partner?.name} sub={partner?.code}>
    {partner&&<dl>{[['Status',label(partner.status)],['Legal name',partner.legal_name],['Authorized person',partner.authorized_person],['Email',partner.email],['Phone',partner.phone],['Location',[partner.district,partner.state].filter(Boolean).join(', ')]].filter(([,value])=>value).map(([key,value])=><React.Fragment key={key}><dt>{key}</dt><dd>{value}</dd></React.Fragment>)}</dl>}
  </Modal>
  <CenterDetail canManage={data.can_manage} center={detail} close={()=>setDetail(null)} edit={()=>{edit(detail);setDetail(null)}} review={()=>setReview({center:detail,remarks:detail.review_remarks||''})}/>
  <CenterForm form={form} setForm={setForm} partners={data.partners} close={()=>{setForm(null);setError('')}} save={saveCenter} saving={saving} error={form?error:''}/>
  <PartnerForm form={partnerForm} setForm={setPartnerForm} close={()=>{setPartnerForm(null);setError('')}} save={savePartner} saving={saving} error={partnerForm?error:''}/>
  <ReviewModal review={review} setReview={setReview} close={()=>{setReview(null);setError('')}} submit={submitReview} saving={saving} error={review?error:''}/></div>;
}



function CenterDetail({center:x,close,edit,review,canManage}){const {t} = useTranslation();return <Modal open={!!x} onClose={close} title={x?.name} sub={`${x?.code||''} · ${x?.partner_name||''}`}>{x&&<><div className={`review-banner ${x.status}`}><ShieldCheck/><div><b>{x.status==='verified'?'Verified training center':x.status==='rejected'?'Changes required':'Verification review pending'}</b><p>{x.review_remarks||'Review the center identity, contact and location profile.'}</p></div></div><div className="review-grid">{[['Partner',x.partner_name],['Center type',x.center_type],['Project',x.project_name||'—'],['SPOC',`${x.spoc_name||'—'} · ${x.spoc_phone||'—'}`],['Location',`${x.city_block||''}, ${x.district}, ${x.state} - ${x.pincode||''}`],['Service radius',x.service_radius_km?`${x.service_radius_km} km`:'—'],['Sector / role',`${x.sector||'—'} · ${x.job_role||'—'}`],['Course / SSC',x.ssc_course||'—'],['Batch design',`${x.batch_duration_hours||'—'} hours · ${x.batch_capacity||'—'} seats`],['Placement commitment',x.placement_commitment_percent!=null?`${x.placement_commitment_percent}%`:'—'],['Accreditations',(x.accreditations||[]).join(', ')||'None declared'],['Operations',`${x.batches} batches · ${x.candidates} candidates · ${x.joined} joined`]].map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}</div>{canManage&&<div className="modal-actions"><button className="btn ghost" onClick={edit}><Edit3/>{t("Edit profile")}</button><button className="btn primary" onClick={review}><ShieldCheck/>{x.status==='pending'?'Review center':'Update review'}</button></div>}</>}</Modal>}

function CenterForm({form,setForm,partners,close,save,saving,error}){const {t} = useTranslation();const set=(k,v)=>setForm({...form,[k]:v});return <Modal open={!!form} onClose={close} title={form?.id?'Edit training center':'Add training center'} sub="Centers can operate independently. A training partner is optional.">{form&&<form onSubmit={save}><FormSection title="Identity and ownership"><div className="form-grid"><Select label={t("Training partner")} value={form.training_partner_id} onChange={v=>set('training_partner_id',v)} options={[["","Independent center"],...partners.map(x=>[x.id,`${x.name} (${label(x.status)})`])]}/><Field label={t("Center name")} value={form.name} onChange={v=>set('name',v)} required/><Select label={t("Center type")} value={form.center_type} onChange={v=>set('center_type',v)} required options={['Individual','Private','Government','NGO','ITI','Polytechnic','College','Skill Training Center'].map(x=>[x,x])}/><Field label="Project name" value={form.project_name} onChange={v=>set('project_name',v)} placeholder="PMKVY, DDU-GKY, CSR…"/></div></FormSection><FormSection title={t("Center contact")}><div className="form-grid"><Field label="SPOC name" value={form.spoc_name} onChange={v=>set('spoc_name',v)} required/><Field label="SPOC mobile" value={form.spoc_phone} onChange={v=>set('spoc_phone',v)} required/><Field label="SPOC email" type="email" value={form.spoc_email} onChange={v=>set('spoc_email',v)} required/><Field label={t("Website")} type="url" value={form.website} onChange={v=>set('website',v)} placeholder="https://"/></div></FormSection><FormSection title={t("Location")}><div className="form-grid"><LocationFields data={form} onChange={setForm} required/><Field label="City / block" value={form.city_block} onChange={v=>set('city_block',v)} required/><Field label={t("PIN code")} value={form.pincode} onChange={v=>set('pincode',v)} required maxLength="6"/><Field label="Full address" value={form.address} onChange={v=>set('address',v)} required wide/><Field label="Nearby railway station" value={form.nearby_railway_station} onChange={v=>set('nearby_railway_station',v)}/><Field label="Nearby bus stand" value={form.nearby_bus_stand} onChange={v=>set('nearby_bus_stand',v)}/><Field label="Candidate service radius (km)" type="number" value={form.service_radius_km} onChange={v=>set('service_radius_km',v)}/></div></FormSection><FormSection title="Training capacity"><div className="form-grid"><Field label={t("Sector")} value={form.sector} onChange={v=>set('sector',v)} required/><Field label="SSC / course" value={form.ssc_course} onChange={v=>set('ssc_course',v)}/><Field label={t("Job role")} value={form.job_role} onChange={v=>set('job_role',v)} required/><Field label="Minimum qualification" value={form.minimum_qualification} onChange={v=>set('minimum_qualification',v)} required/><Field label="Batch duration (hours)" type="number" value={form.batch_duration_hours} onChange={v=>set('batch_duration_hours',v)} required/><Field label="Batch capacity" type="number" value={form.batch_capacity} onChange={v=>set('batch_capacity',v)} required/><Field label="Placement commitment (%)" type="number" value={form.placement_commitment_percent} onChange={v=>set('placement_commitment_percent',v)} required/><label className="field-label wide">Accreditation declarations<div className="check-row">{['NSQF','SSC','NSDC','DGT'].map(x=><label key={x}><input type="checkbox" checked={form.accreditations.includes(x)} onChange={e=>set('accreditations',e.target.checked?[...form.accreditations,x]:form.accreditations.filter(y=>y!==x))}/>{x}</label>)}</div></label></div></FormSection>{error&&<p className="reg-submit-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="btn ghost" onClick={close}>{t("Cancel")}</button><button className="btn primary" disabled={saving}>{saving?t("Saving…"):form.id?t("Save changes"):'Create center'}</button></div></form>}</Modal>}

function PartnerForm({form,setForm,close,save,saving,error}){const {t} = useTranslation();const set=(k,v)=>setForm({...form,[k]:v});return <Modal open={!!form} onClose={close} title="Register training partner" sub="Create the parent organization before adding its centers.">{form&&<form onSubmit={save}><div className="form-grid"><Field label={t("Organization name")} value={form.name} onChange={v=>set('name',v)} required/><Field label="Legal name" value={form.legal_name} onChange={v=>set('legal_name',v)}/><Field label="PAN" value={form.pan} onChange={v=>set('pan',v.toUpperCase())} maxLength="10"/><Field label="GST / Udyam" value={form.gst_udyam} onChange={v=>set('gst_udyam',v)}/><Field label="Company email" type="email" value={form.email} onChange={v=>set('email',v)} required/><Field label="Company phone" value={form.phone} onChange={v=>set('phone',v)} required/><Field label="Authorized person" value={form.authorized_person} onChange={v=>set('authorized_person',v)} required/><Field label="Authorized person phone" value={form.authorized_person_phone} onChange={v=>set('authorized_person_phone',v)} required/><LocationFields data={form} onChange={setForm}/><Field label={t("Address")} value={form.address} onChange={v=>set('address',v)} wide/></div>{error&&<p className="reg-submit-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="btn ghost" onClick={close}>{t("Cancel")}</button><button className="btn primary" disabled={saving}>{saving?t("Saving…"):'Create partner'}</button></div></form>}</Modal>}

function ReviewModal({review,setReview,close,submit,saving,error}){const {t} = useTranslation();return <Modal open={!!review} onClose={()=>{if(!saving)close()}} title={`Review ${review?.center?.name||'center'}`} sub="The decision and remarks are stored in the audit trail.">{review&&<><div className="review-decision"><ShieldCheck/><div><b>Manual document review</b><p>Check the center identity, contact and address. Training courses are managed separately in batches.</p></div></div><label className="field-label">{t("Review remarks")}<textarea rows="4" disabled={saving} value={review.remarks} onChange={e=>setReview({...review,remarks:e.target.value})} placeholder="Record missing evidence, corrections or approval notes…"/></label>{error&&<p className="reg-submit-error" role="alert">{error}</p>}<div className="modal-actions"><button className="btn ghost" disabled={saving} onClick={close}>{t("Cancel")}</button><button className="btn danger" disabled={saving} onClick={()=>submit('rejected')}>Reject with remarks</button><button className="btn primary" disabled={saving} onClick={()=>submit('verified')}><CheckCircle2/>Approve center</button></div></>}</Modal>}

function FormSection({title,children}){return <section className="form-section"><h3>{title}</h3>{children}</section>}
function Field({label,value,onChange,type='text',wide=false,...props}){return <label className={`field-label ${wide?'wide':''}`}>{label}<input type={type} value={value??''} onChange={e=>onChange(e.target.value)} {...props}/></label>}
function Select({label,value,onChange,options,required}){const {t} = useTranslation();return <label className="field-label">{label}<select value={value??''} onChange={e=>onChange(e.target.value)} required={required}><option value="">{t("Select")}</option>{options.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>}
