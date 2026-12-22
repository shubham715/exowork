import {WorkspaceStats} from '../../components/WorkspaceUI.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React,{useEffect,useMemo,useState}from'react';

import{useNavigate,useSearchParams}from'react-router-dom';

import{CalendarDays,ClipboardList,CheckCircle2,Clock3,Plus,Search,Users,UserRound,AlertTriangle,ArrowRight,LockKeyhole,Mail,BriefcaseBusiness,ChartNoAxesColumn,Pencil,UserPlus}from'lucide-react';

import{Modal,PageHead,Status}from'../../components/UI';

import{useToast}from'../../App';

import axios from 'axios';

import{batchStage,daysUntil}from'./centerStore';

import'./batch-members.css';



const blank={code:'',sector:'',jobRole:'',trainer:'',trainerPhone:'',startDate:'',endDate:'',capacity:'',status:'Ongoing'};

export default function TrainingBatches(){const {t,intlLocale} = useTranslation();

  const [created,setCreated]=useState(false);
  const [params,change]=useSearchParams();
  const nav=useNavigate(),toast=useToast();

  const[batches,setBatches]=useState([]),[candidates,setCandidates]=useState([]),[query,setQuery]=useState(''),[status,setStatus]=useState('All');

  const[editing,setEditing]=useState(null),[form,setForm]=useState(null),[detail,setDetail]=useState(null),[assigning,setAssigning]=useState(null);

  const[centerIdentity,setCenterIdentity]=useState({}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');

  const message=e=>Object.values(e.response?.data?.errors||{}).flat().join(' ')||e.response?.data?.message||t('The operation failed. Please try again.');

  const load=async()=>{setLoading(true);setError('');try{const [b,c]=await Promise.all([axios.get('/center-api/batches'),axios.get('/center-api/candidates')]);setBatches(b.data.batches);setCandidates(c.data.candidates);setCenterIdentity({center:b.data.center.name,centerCode:b.data.center.code})}catch(e){setError(message(e));throw e}finally{setLoading(false)}};

  useEffect(()=>{load().catch(()=>{})},[]);

  const rows=useMemo(()=>batches.filter(b=>(status==='All'||batchStage(b)===status)&&[b.code,b.sector,b.jobRole,b.trainer].join(' ').toLowerCase().includes(query.toLowerCase())),[batches,query,status]);

  const reserveCode=async()=>{
    setBusy(true);
    setError('');
    try {
      const {data:{code,reservation}}=await axios.post('/center-api/batches/reserve-code');
      setForm(current=>({...current,code,reservation}));
    } catch(e){setError(message(e))} finally{setBusy(false)}
  };
  const openCreate=()=>{
    setEditing(null);
    setForm(blank);
    reserveCode();
  };
  useEffect(()=>{if(params.has('create')&&!loading&&!error){openCreate();change({}, {replace:true})}},[params,loading,error]);

  const save=async()=>{

    if(busy||!form.code)return;setBusy(true);setError('');

    try {
      const {data:{batch}}=await axios[editing?'put':'post'](editing?'/center-api/batches/'+editing.id:'/center-api/batches',form);
      setBatches(list=>editing?list.map(b=>b.id===batch.id?batch:b):[batch,...list]);
      if(editing){
        setCandidates(list=>list.map(c=>c.batch===editing.code?{...c,batchEnd:batch.endDate}:c));
        toast(t('Batch saved'));
      } else {
        setQuery('');
        setStatus('All');
      }
      setCreated(!editing);
      setDetail(batch);
      setForm(null);
    } catch(e){
      if(!editing&&e.response?.data?.errors?.code)setForm(current=>({...current,code:'',reservation:''}));
      setError(message(e));
    } finally{setBusy(false)}
  };

  const closeForm=()=>{if(!busy){setError('');setForm(null);setDetail(editing)}};
  const closePicker=()=>{if(!busy){setError('');setDetail(assigning);setAssigning(null)}};
  const closeDetail=()=>{setDetail(null);setCreated(false)};

  const startAssigning=batch=>{setDetail(null);setAssigning(batch)};

  const applyAssignments=async selectedIds=>{

    if(busy)return;setBusy(true);setError('');

    try{await axios.post(`/center-api/batches/${assigning.id}/assign`,{candidates:selectedIds});setAssigning(null);setCreated(false);await load();setDetail(assigning);toast(t('Candidates assigned'))}catch(e){setError(message(e))}finally{setBusy(false)}

  };

  const stats={total:batches.length,ongoing:batches.filter(b=>batchStage(b)==='Ongoing').length,soon:batches.filter(b=>{const d=daysUntil(b.endDate);return d>=0&&d<=15}).length,trainees:candidates.filter(c=>batches.some(b=>b.code===c.batch)).length};

  return <>

    <PageHead kicker="TRAINING OPERATIONS" title={t("Training batches")} sub={t("Create actual batches, add registered candidates and track training through placement eligibility.")}>

      <button className="btn ghost" onClick={()=>nav('/center/candidates')}><Users/>{t("View candidates")}</button><button className="btn primary" disabled={loading||!centerIdentity.center} onClick={openCreate}><Plus/>{t("Create batch")}</button>

    </PageHead>

    {error&&!form&&!assigning&&<p role="alert">{error}<button type="button" onClick={()=>load().catch(()=>{})}>{t("Retry")}</button></p>}

    {loading&&<LoadingSkeleton label={t("Loading batches…")}/>}

    <WorkspaceStats items={[
      {icon:CalendarDays, label:t('Total batches'), value:stats.total},
      {icon:Clock3, label:t('Ongoing'), value:stats.ongoing},
      {icon:AlertTriangle, label:t('Ending in 15 days'), value:stats.soon},
      {icon:Users, label:t('Linked candidates'), value:stats.trainees},
    ]}/>

    <section className="workspace-card"><div className="workspace-toolbar"><div className="search-box"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Search batch code, sector, job role or trainer…")}/></div><select value={status} onChange={e=>setStatus(e.target.value)}>{['All','Upcoming','Ongoing','Completed','Cancelled'].map(x=><option key={x} value={x}>{t(x)}</option>)}</select></div>

      <div className="batch-table table-scroll data-table"><table><thead><tr><th>{t("Actual batch")}</th><th>{t("Trade & trainer")}</th><th>{t("Training period")}</th><th>{t("Candidates")}</th><th>{t("Tracking")}</th><th aria-label={t("Actions")}/></tr></thead><tbody>{rows.map(b=>{const members=candidates.filter(c=>c.batch===b.code),stage=batchStage(b),days=daysUntil(b.endDate);return <tr key={b.id} onClick={()=>setDetail(b)}><td><button type="button" className="table-record-link" onClick={()=>setDetail(b)}>{b.code}</button><small>{b.sector}</small></td><td><b>{b.jobRole}</b><small>{b.trainer} · {b.trainerPhone}</small></td><td><b>{formatDate(b.startDate,intlLocale)} – {formatDate(b.endDate,intlLocale)}</b><small>{stage==='Ongoing'?(days<=15?t('{days} days to completion',{days:Math.max(days,0)}):t('Training in progress')):t(stage)}</small></td><td><b>{members.length}{b.capacity!=null&&" / "+b.capacity}</b>{b.capacity!=null&&<div className="mini-progress"><i style={{width:`${Math.min(100,members.length/b.capacity*100)}%`}}/></div>}</td><td><Status tone={stage.toLowerCase()}>{stage}</Status>{days>=0&&days<=15&&<small className="ready-note">{t("Placement window active")}</small>}</td><td><button type="button" className="table-row-action" aria-label={t('View batch {code}',{code:b.code})} onClick={()=>setDetail(b)}><ArrowRight/></button></td></tr>})}</tbody></table>{!rows.length&&<div className="workspace-empty">{t("No batches match these filters.")}</div>}</div>

    </section>

    <Modal className="batch-flow" open={!!form} onClose={closeForm}
      title={editing?t('Edit training batch'):t('Create training batch')} sub={centerIdentity.center}>
      {form&&<form onSubmit={e=>{e.preventDefault();save()}}>
        {!editing&&<BatchSteps current={1}/>}
        {!form.code&&<p role="status">{busy?t('Getting batch code…'):<button type="button" className="btn ghost" onClick={reserveCode}>{t('Get a new batch code')}</button>}</p>}
        <div className="form-grid">
          {[
            ['code','Actual batch code'],['capacity','Candidate capacity','number'],
            ['sector','Sector'],['jobRole','Course / job role'],
            ['startDate','Start date','date'],['endDate','Expected end date','date'],
            ['trainer','Trainer name'],['trainerPhone','Trainer contact','tel']
          ].map(([name,label,type])=><Field key={name} name={name} label={label} type={type}
            startDate={form.startDate} value={form[name]} onChange={v=>setForm({...form,[name]:v})}/>)}
        </div>
        {error&&<p role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn ghost" disabled={busy} onClick={closeForm}>{t('Cancel')}</button>
          <button className="btn primary" disabled={busy||!form.code}>{busy&&form.code?t('Saving…'):editing?t('Save batch'):t('Create batch & continue')}{!editing&&<ArrowRight/>}</button>
        </div>
      </form>}
    </Modal>

    <Modal className="batch-flow" open={!!detail} onClose={closeDetail}
      title={created?t('Batch created'):detail?.code}
      sub={detail?[created&&detail.code,detail.jobRole,detail.sector].filter(Boolean).join(' · '):''}>
      {detail&&<BatchDetail batch={detail} created={created} candidates={candidates} onClose={closeDetail}
        onEdit={()=>{setEditing(detail);setForm({...detail});setDetail(null)}}
        onAssign={()=>startAssigning(detail)}/>}
    </Modal>

    <Modal open={!!assigning} onClose={closePicker} title={t('Add existing candidates to {batch}',{batch:assigning?.code||''})} sub={t("Select registered candidates. Assignments are saved with an audit history.")}>{assigning&&<CandidatePicker batch={assigning} candidates={candidates} onCancel={closePicker} error={error} busy={busy} onSave={applyAssignments}/>}</Modal>

  </>;

}

function BatchSteps({current}){
  const {t}=useTranslation();
  return <ol className="batch-steps" aria-label={t('Batch setup')}>
    {[[ClipboardList,t('Batch details')],[Users,t('Add students')]].map(([Icon,label],i)=>{
      const done=current>i+1;
      return <li key={i} aria-current={current===i+1?'step':undefined} className={done?'complete':''}>
        <span aria-hidden="true">{done?<CheckCircle2 size={20}/>:<Icon size={20}/>}</span>
        <div><small>{t('Step {number}',{number:i+1})}</small><b>{label}</b></div>
      </li>
    })}
  </ol>
}

function BatchDetail({batch,created,candidates,onEdit,onAssign,onClose}){
  const nav=useNavigate();
  const {t,intlLocale}=useTranslation();
  const members=candidates.filter(c=>c.batch===batch.code);
  const days=daysUntil(batch.endDate);
  const cancelled=batch.status==='cancelled';
  const full=batch.capacity!=null&&members.length>=batch.capacity;
  const actions=[
    [Mail,t('Invite students'),t('Share a link. Students who register with it join this batch automatically.'),()=>nav('/center/candidates?invite='+batch.id)],
    [UserPlus,t('Register a new student'),t('Fill in the student’s details for them.'),()=>nav('/center/candidates/new?batch='+encodeURIComponent(batch.code))],
    [Users,t('Add existing students'),t('Choose students already registered at your center.'),onAssign]
  ];
  const facts=<div className="batch-detail-grid">
    <span>{t('Training period')}<b>{formatDate(batch.startDate,intlLocale)} – {formatDate(batch.endDate,intlLocale)}</b></span>
    <span>{t('Trainer')}<b>{[batch.trainer,batch.trainerPhone].filter(Boolean).join(' · ')||t('Not recorded')}</b></span>
    <span>{t('Capacity')}<b>{members.length}{batch.capacity!=null&&' / '+batch.capacity}</b></span>
    <span>{t('Placement eligibility')}<b>{cancelled?t('Cancelled'):days<0?t('Training completed'):days<=15?t('Placement window active'):t('Opens in {days} days',{days:days-15})}</b></span>
  </div>;
  return <>
    {created?<BatchSteps current={2}/>:facts}
    {cancelled||full?<p role="status">{cancelled?t('This batch is cancelled.'):t('This batch is full. Edit the capacity to add more students.')}</p>:
      <section className="batch-options">
        <h3>{created?t('How would you like to add students?'):t('Add students')}</h3>
        {actions.map(([Icon,label,help,action])=><button key={label} type="button" onClick={action}>
          <span><Icon size={20}/></span><span><b>{label}</b><small>{help}</small></span><ArrowRight size={18}/>
        </button>)}
      </section>}
    {created?<details className="batch-review"><summary>{t('Review batch details')}</summary>{facts}</details>:<>
      <div className="batch-tools">
        <button className="btn ghost" onClick={()=>nav('/center/batches/stats?batch='+batch.id)}><ChartNoAxesColumn/>{t('Student progress')}</button>
        <button className="btn ghost" onClick={()=>nav('/center/jobs?batch='+batch.id)}><BriefcaseBusiness/>{t('Find jobs')}</button>
      </div>
      <h3>{t('Assigned candidates')} ({members.length})</h3>
      <div className="batch-members">{members.map(c=><div key={c.id}><UserRound/><span><b>{c.firstName} {c.lastName}</b>
        <small>{c.id} · {t(c.trainingStatus)}{c.assignedAt&&' · '+t('Assigned on {date}',{date:formatDate(c.assignedAt.slice(0,10),intlLocale)})}</small>
      </span><Status tone={c.available==='Yes'?'active':'pending'}>{c.available}</Status></div>)}
      {!members.length&&<p>{t('No students yet.')}</p>}</div>
    </>}
    <div className="modal-actions">
      <button className="btn ghost" onClick={onEdit}><Pencil/>{t('Edit batch')}</button>
      <button className="btn ghost" onClick={onClose}>{created?t('Add students later'):t('Done')}</button>
    </div>
  </>
}

function CandidatePicker({batch,candidates,onCancel,onSave,busy,error}){
  const {t}=useTranslation();
  const [query,setQuery]=useState(''),[selected,setSelected]=useState([]);
  const remaining=batch.capacity==null?1000:Math.max(0,Number(batch.capacity)-candidates.filter(c=>c.batch===batch.code).length);
  const limit=Math.min(remaining,1000);
  const available=candidates.filter(c=>c.batch!==batch.code&&[c.id,c.firstName,c.lastName,c.whatsapp,c.batch,c.skills].join(' ').toLowerCase().includes(query.toLowerCase()));
  const visible=new Set(available.map(c=>c.id));
  const toggle=id=>setSelected(rows=>rows.includes(id)?rows.filter(x=>x!==id):rows.length>=limit?rows:[...rows,id]);
  const toggleVisible=checked=>setSelected(rows=>checked
    ?Array.from(new Set([...rows,...visible])).slice(0,limit)
    :rows.filter(id=>!visible.has(id)));
  return <>{error&&<p role="alert">{error}</p>}<div className="assignment-summary"><div><b>{selected.length}</b><span>{t("selected")}</span></div><div><b>{remaining}</b><span>{t("seats available")}</span></div><p>{t("Adding a candidate who is already in another batch will move their active assignment here while preserving the previous batch in assignment history.")}</p></div><div className="candidate-picker-search search-box"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Search registered candidates by name, ID, mobile or skill…")}/></div><div className="candidate-picker"><label className="picker-select-all"><input type="checkbox" checked={available.length>0&&available.every(c=>selected.includes(c.id))} disabled={busy||!available.length||available.length>limit-selected.filter(id=>!visible.has(id)).length} onChange={e=>toggleVisible(e.target.checked)}/><b>{t("Select all visible")}</b><small>{t('Up to {count} students',{count:limit})}</small></label>{available.map(c=><label key={c.id} className={selected.includes(c.id)?'selected':''}><input type="checkbox" disabled={busy||(!selected.includes(c.id)&&selected.length>=limit)} checked={selected.includes(c.id)} onChange={()=>toggle(c.id)}/><span className="picker-avatar">{c.firstName?.[0]}{c.lastName?.[0]}</span><span><b>{c.firstName} {c.lastName}</b><small>{c.id} · {mask(c.whatsapp)} · {c.skills||t('Skills not added')}</small></span><em>{c.batch?<><b>{t("Current batch")}</b>{c.batch}</>:t('Unassigned')}</em></label>)}{!available.length&&<div className="workspace-empty">{t("No eligible registered candidates found.")}</div>}</div><div className="modal-actions"><button className="btn ghost" disabled={busy} onClick={onCancel}>{t("Cancel")}</button><button className="btn primary" disabled={busy||!selected.length} onClick={()=>onSave(selected)}><UserPlus/>{!selected.length?t('Add students'):selected.length===1?t('Add 1 student'):t('Add {count} students',{count:selected.length})}</button></div></>}

const batchPlaceholders={



  'Sector':'Enter the training sector',

  'Course / job role':'Enter the course or job role',

  'Trainer name':'Enter the trainer full name',

  'Trainer contact':'Enter a 10-digit mobile number',

  'Candidate capacity':'Enter the maximum candidate count',

};

const fieldHelp={
  code:'Assigned automatically by your center. This code cannot be changed.',
  capacity:'Maximum students in this batch. Enter 30 for 30 seats.',
  sector:'The industry this course belongs to, such as Healthcare.',
  jobRole:'What students will train for, such as Nursing Assistant.',
};

function Field({name,label,value,onChange,startDate,type='text'}){
  const {t}=useTranslation();
  const locked=name==='code';
  const hint=fieldHelp[name];
  const id='batch-field-'+name;
  return <div className="field-label">
    <label htmlFor={id}>{t(label)} {locked?<LockKeyhole size={14} aria-hidden="true"/>:<span className="required-mark" aria-hidden="true">*</span>}</label>
    <input id={id} readOnly={locked} required={!locked} aria-describedby={hint?id+'-help':undefined} name={name} type={type} placeholder={batchPlaceholders[label]?t(batchPlaceholders[label]):undefined}
      min={type==='number'?1:name==='endDate'?startDate:undefined} max={type==='number'?100000:undefined}
      inputMode={type==='tel'?'numeric':undefined} pattern={type==='tel'?'[0-9]{10}':undefined}
      maxLength={type==='tel'?10:name==='code'?80:255} value={value} onChange={e=>onChange(e.target.value)}/>
    {hint&&<small id={id+'-help'}>{t(hint)}</small>}
  </div>
}

function formatDate(value,locale='en-IN'){return value?new Date(value+'T00:00:00').toLocaleDateString(locale,{day:'2-digit',month:'short',year:'numeric'}):'—'}

function mask(value=''){return value.length>=4?`${value.slice(0,2)}••• ••${value.slice(-3)}`:value||'No mobile'}

