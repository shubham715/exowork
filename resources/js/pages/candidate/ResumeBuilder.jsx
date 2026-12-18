import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React,{useEffect,useRef,useState}from'react';
import axios from'axios';
import{Download,Printer,Camera,Save,CheckCircle2,FileText,ArrowUpRight,Plus,Trash2,ChevronUp,ChevronDown,Pencil,BriefcaseBusiness,GraduationCap}from'lucide-react';
import{Link,useNavigate}from'react-router-dom';
import{PageHead,Modal}from'../../components/UI';
import{useToast}from'../../App';
import './resume-builder.css';


const text=value=>Array.isArray(value)?value.map(text).filter(Boolean).join(', '):String(value??'').trim();
const splitSkills=value=>Array.isArray(value)?value.map(text).filter(Boolean):text(value).split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
const entryTypes={work:'Work experience',internship:'Internship',training:'Training'};
const blankEntry=(type='work')=>({id:crypto.randomUUID(),type,role:'',organization:'',location:'',start:'',end:'',current:false,details:''});
const hasEntryContent=entry=>['role','organization','location','details','start','end'].some(key=>text(entry[key]));
const profileEntries=candidate=>{
  const entries=[];
  if([candidate.experience_details,candidate.recent_company,candidate.work_started_month].some(text))entries.push({...blankEntry('work'),role:'',organization:text(candidate.recent_company),start:text(candidate.work_started_month),details:text(candidate.experience_details)});
  if(candidate.training_linked&&[candidate.training_course,candidate.training_center,candidate.training_partner].some(text))entries.push({...blankEntry('training'),role:text(candidate.training_course),organization:[candidate.training_center,candidate.training_partner].map(text).filter((x,i,a)=>x&&a.indexOf(x)===i).join(' | '),end:text(candidate.batch_end_date).slice(0,7),details:text(candidate.training_status)});
  return entries;
};

export default function ResumeBuilder(){
  const {t} = useTranslation();
  const toast=useToast(),navigate=useNavigate(),paper=useRef();
  const[profile,setProfile]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const[photo,setPhoto]=useState(false),[template,setTemplate]=useState('professional'),[accent,setAccent]=useState('#233c50');
  const[entries,setEntries]=useState([]),[preview,setPreview]=useState(''),[previewError,setPreviewError]=useState('');
  const[editor,setEditor]=useState(null),[editingEntries,setEditingEntries]=useState([]),[editingText,setEditingText]=useState(''),[openEntry,setOpenEntry]=useState(null);
  const[summary,setSummary]=useState(''),[skillsText,setSkillsText]=useState(''),[printing,setPrinting]=useState(false);
  const loadProfile=()=>{
    setLoading(true);setError('');
    axios.get('/candidate-api/profile/details').then(({data})=>{
      const candidate=data.candidate;
      setProfile(candidate);setEntries(profileEntries(candidate));setSkillsText(splitSkills(candidate.skills).join(', '));
      setPhoto(Boolean(candidate.photo_consent&&candidate.photo_added));
      try{
        const draft=candidate.resume_settings||JSON.parse(localStorage.getItem('resume-draft:'+candidate.candidate_code)||'null');
        if(draft){if(typeof draft.photo==='boolean')setPhoto(draft.photo);if(Array.isArray(draft.entries))setEntries(draft.entries.filter(e=>e&&entryTypes[e.type]).map(e=>({...blankEntry(e.type),role:text(e.role),organization:text(e.organization),location:text(e.location),start:/^\d{4}-\d{2}$/.test(e.start)?e.start:'',end:/^\d{4}-\d{2}$/.test(e.end)?e.end:'',current:Boolean(e.current),details:text(e.details)})));setSummary(text(draft.summary));setSkillsText(text(draft.skillsText));setTemplate(['professional','classic','compact'].includes(draft.template)?draft.template:'professional');setAccent(/^#[0-9a-f]{6}$/i.test(draft.accent)?draft.accent:'#233c50');}
      }catch{}
    }).catch(error=>{
      if(error.response?.status===401)navigate('/login',{replace:true});
      else setError('Your resume details could not be loaded. Please try again.');
    }).finally(()=>setLoading(false));
  };
  useEffect(()=>{loadProfile()},[]);
  const settings=(overrides={})=>({summary,skillsText,template,accent,photo,entries,...overrides});
  useEffect(()=>{
    if(!profile)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      axios.post('/candidate-api/resume/preview',settings(),{signal:controller.signal,responseType:'text'})
        .then(({data})=>{setPreview(data);setPreviewError('');})
        .catch(error=>{if(error.code!=='ERR_CANCELED')setPreviewError('Resume preview could not be loaded. Please try again.');});
    },200);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[profile,summary,skillsText,template,accent,photo,entries]);
  const persist=async(overrides={})=>{
    const draft=settings(overrides);
    await axios.put('/candidate-api/resume',draft);
    try{localStorage.setItem('resume-draft:'+profile.candidate_code,JSON.stringify(draft));}catch{}
  };
  const openEditor=(type,add=false)=>{
    setEditor(type);
    if(type==='summary'||type==='skills'){setEditingText(type==='summary'?summary:skillsText);return;}
    const items=entries.filter(entry=>entry.type===type).map(entry=>({...entry}));
    if(add||!items.length){const entry=blankEntry(type);items.push(entry);setOpenEntry(entry.id);}else setOpenEntry(items[0].id);
    setEditingEntries(items);
  };
  const addEditingEntry=()=>{const entry=blankEntry(editor);setEditingEntries(items=>[...items,entry]);setOpenEntry(entry.id);};
  const updateEntry=(id,key,value)=>setEditingEntries(items=>items.map(item=>item.id===id?{...item,[key]:value,...(key==='current'&&value?{end:''}:{})}:item));
  const moveEntry=(index,direction)=>setEditingEntries(items=>{const next=[...items];[next[index],next[index+direction]]=[next[index+direction],next[index]];return next;});
  const editorInvalidDates=editingEntries.some(entry=>!entry.current&&entry.start&&entry.end&&entry.end<entry.start);
  const applyEditor=async()=>{
    if(editor!=='summary'&&editor!=='skills'&&editorInvalidDates)return;
    const nextSummary=editor==='summary'?editingText:summary;
    const nextSkills=editor==='skills'?editingText:skillsText;
    const nextEntries=editor==='summary'||editor==='skills'?entries:[...entries.filter(entry=>entry.type!==editor),...editingEntries.filter(hasEntryContent)];
    setSummary(nextSummary);setSkillsText(nextSkills);setEntries(nextEntries);
    try{await persist({summary:nextSummary,skillsText:nextSkills,entries:nextEntries});toast('Resume changes saved to your account');}
    catch{toast('Resume changes could not be saved. Please try again.');return;}
    setEditor(null);
  };
  const invalidDates=entries.some(entry=>!entry.current&&entry.start&&entry.end&&entry.end<entry.start);
  const saveDraft=async()=>{
    if(invalidDates){toast('Please correct the end dates before saving.');return;}
    try{await persist();toast('Resume saved to your account');}
    catch{toast('Resume could not be saved. Please try again.');}
  };
  const printResume=async()=>{
    if(printing||invalidDates||!preview||previewError)return;
    setPrinting(true);
    try{await persist();await paper.current.contentDocument.fonts.ready;paper.current.contentWindow.focus();paper.current.contentWindow.print();}
    catch{toast('Resume could not be prepared. Please try again.');}
    finally{setPrinting(false);}
  };
  const downloadResume=async()=>{
    if(printing||invalidDates)return;
    setPrinting(true);
    try{
      const {data}=await axios.post('/candidate-api/resume/download',settings(),{responseType:'blob'});
      const url=URL.createObjectURL(data),link=document.createElement('a');
      link.href=url;link.download=profile.candidate_code+'-resume.pdf';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch{toast('PDF could not be downloaded. Please try again.');}
    finally{setPrinting(false);}
  };
  if(loading)return <LoadingSkeleton label="Loading your resume details..."/>;
  if(error)return <div role="alert"><p>{error}</p><button className="btn ghost" onClick={loadProfile}>{t("Try again")}</button></div>;
  const skills=splitSkills(skillsText);
  const visibleEntryTypes=Object.entries(entryTypes).filter(([type])=>type!=='training'||profile.training_linked);
  const checks=[['Contact',Boolean(text(profile.whatsapp)||text(profile.email))],['Education',Boolean(text(profile.qualification))],['Skills',skills.length>0],['Summary',Boolean(text(summary))]];
  return <div className="cv-builder-page">
    <PageHead kicker={t("YOUR NEXT OPPORTUNITY")} title="Resume builder" sub="A clear, professional resume built from your profile.">
      <button className="btn ghost" disabled={printing||invalidDates||!preview||Boolean(previewError)} onClick={printResume}><Printer/>Print</button>
      <button className="btn primary" disabled={printing||invalidDates} onClick={downloadResume}><Download/>{printing?'Preparing...':'Save as PDF'}</button>
    </PageHead>
    <div className="cv-workspace">
      <aside className="cv-controls">
        <section><span className="cv-control-kicker">MAKE IT YOURS</span><h3>Resume settings</h3><p>Your profile details are filled in automatically.</p><Link className="cv-profile-link" to="../profile">Update profile details <ArrowUpRight size={15}/></Link></section>
        <section className="cv-section-menu"><h3>Resume sections</h3><p>Choose a section to add or edit details.</p>
          {[['summary','Professional summary',FileText,text(summary)?'Added':'Add introduction'],['skills','Skills',CheckCircle2,splitSkills(skillsText).length+' skills'],...visibleEntryTypes.map(([type,label])=>[type,label,type==='training'?GraduationCap:BriefcaseBusiness,entries.filter(e=>e.type===type&&hasEntryContent(e)).length+' entries'])].map(([type,label,Icon,meta])=><div className="cv-menu-row" key={type}>
            <button type="button" className="cv-menu-label" onClick={()=>openEditor(type)}><Icon size={17}/><span><b>{t(label)}</b><small>{meta}</small></span></button>
            <button type="button" className="cv-menu-icon" aria-label={'Edit '+label.toLowerCase()} title={'Edit '+label.toLowerCase()} onClick={()=>openEditor(type)}><Pencil size={15}/></button>
            {entryTypes[type]&&<button type="button" className="cv-menu-icon" aria-label={'Add '+label.toLowerCase()} title={'Add '+label.toLowerCase()} onClick={()=>openEditor(type,true)}><Plus size={16}/></button>}
          </div>)}
        </section>
        <section><h3>Layout</h3><div className="cv-layout-options">{['professional','classic','compact'].map(x=><button key={x} className={template===x?'selected':''} onClick={()=>setTemplate(x)} aria-pressed={template===x}><FileText size={19}/><span>{x}</span>{template===x&&<CheckCircle2 size={15}/>}</button>)}</div></section>
        <section><h3>Accent</h3><div className="cv-colors">{['#233c50','#176f63','#315be8','#5b436c','#282828'].map(c=><button key={c} aria-label={'Use '+c+' accent'} aria-pressed={accent===c} style={{background:c}} className={accent===c?'selected':''} onClick={()=>setAccent(c)}/>)}</div></section>
        {profile.photo_added&&<section><label className="cv-photo-toggle"><Camera size={18}/><span>Include profile photo</span><input type="checkbox" checked={photo} onChange={e=>setPhoto(e.target.checked)}/></label></section>}
        <button className="btn ghost block" onClick={saveDraft}><Save size={16}/>Save resume</button>
        <p className="cv-local-note">Saved resume details and design are used when employers download your generated resume.</p>
      </aside>
      <main className="cv-preview-area">
        <div className="cv-preview-toolbar"><span>RESUME PREVIEW</span><span>A4 / {template}</span></div>
        <div className="cv-paper-scroll">
          {previewError&&<p role="alert">{previewError}</p>}
          <iframe ref={paper} title="Resume preview" className="cv-document-frame" srcDoc={preview} sandbox="allow-same-origin allow-modals" />
        </div>
        <div className="cv-completeness"><div>{checks.map(([label,complete])=><span key={label} className={complete?'complete':''}><CheckCircle2 size={14}/>{label}</span>)}</div><p>Empty sections are left out. Save as PDF downloads the same resume shown in the preview.</p></div>
      </main>
    </div>
    <Modal open={Boolean(editor)} onClose={()=>setEditor(null)} title={editor==='summary'?'Professional summary':editor==='skills'?t("Skills"):entryTypes[editor]||'Resume section'} sub={editor==='summary'?'Introduce your background and the work you are seeking.':editor==='skills'?'Separate each skill with a comma.':'Add, edit or remove entries. Save changes to update your resume.'} className="cv-manage-modal" footer={<><button type="button" className="btn ghost" onClick={()=>setEditor(null)}>{t("Cancel")}</button><button type="button" className="btn primary" disabled={Boolean(entryTypes[editor])&&editorInvalidDates} onClick={applyEditor}><CheckCircle2 size={16}/>{t("Save changes")}</button></>}>
      {editor==='summary'||editor==='skills'?<label className="cv-popup-text-label">{editor==='summary'?'Your professional summary':'Your skills'}<textarea className="cv-popup-text" rows={editor==='summary'?7:4} value={editingText} placeholder={editor==='summary'?'Write a short introduction about yourself...':'e.g. Machine operation, Quality inspection'} onChange={e=>setEditingText(e.target.value)}/></label>:<>
        <div className="cv-popup-list">
          {editingEntries.map((entry,index)=><div className="cv-entry-editor" key={entry.id}>
            <div className="cv-popup-entry-heading"><button type="button" aria-expanded={openEntry===entry.id} onClick={()=>setOpenEntry(openEntry===entry.id?null:entry.id)}><span><b>{entry.role||entry.organization||'New '+(entryTypes[editor]||'entry').toLowerCase()}</b>{entry.role&&entry.organization&&<small>{entry.organization}</small>}</span><Pencil size={16}/></button></div>
            {openEntry===entry.id&&<>
            <div className="cv-entry-form">
              <label>{entry.type==='training'?'Course / programme':'Job title / role'}<input value={entry.role} placeholder={entry.type==='training'?'e.g. CNC machine operation':'e.g. Warehouse assistant'} onChange={e=>updateEntry(entry.id,'role',e.target.value)}/></label>
              <label>{entry.type==='training'?'Institute / training center':'Company / organization'}<input value={entry.organization} placeholder={t("Organization name")} onChange={e=>updateEntry(entry.id,'organization',e.target.value)}/></label>
              <label>{t("Location ")}<small>{t("(optional)")}</small><input value={entry.location} placeholder="City, state" onChange={e=>updateEntry(entry.id,'location',e.target.value)}/></label>
              <label>Start month<input type="month" value={entry.start} max={!entry.current&&entry.end?entry.end:undefined} onChange={e=>updateEntry(entry.id,'start',e.target.value)}/></label>
              <label>End month<input type="month" disabled={entry.current} min={entry.start||undefined} value={entry.end} onChange={e=>updateEntry(entry.id,'end',e.target.value)}/></label>
              <label className="cv-current-entry"><input type="checkbox" checked={entry.current} onChange={e=>updateEntry(entry.id,'current',e.target.checked)}/>{entry.type==='training'?'Currently attending':entry.type==='internship'?'Currently interning here':'Currently working here'}</label>
              {!entry.current&&entry.start&&entry.end&&entry.end<entry.start&&<p className="cv-entry-error" role="alert">End month must be on or after start month.</p>}
              <label className="cv-entry-description">{entry.type==='training'?'Practical learning / projects':'Responsibilities / achievements'}<textarea rows={4} value={entry.details} placeholder="One point per line. Describe your actual work or learning." onChange={e=>updateEntry(entry.id,'details',e.target.value)}/></label>
              <div className="cv-entry-actions"><button type="button" aria-label="Move entry up" disabled={index===0} onClick={()=>moveEntry(index,-1)}><ChevronUp size={16}/></button><button type="button" aria-label="Move entry down" disabled={index===editingEntries.length-1} onClick={()=>moveEntry(index,1)}><ChevronDown size={16}/></button><button type="button" className="cv-remove-entry" onClick={()=>setEditingEntries(items=>items.filter(item=>item.id!==entry.id))}><Trash2 size={14}/>Remove entry</button></div>
            </div>
            </>}
          </div>)}
          {!editingEntries.length&&<p className="cv-popup-empty">No entries yet. Add one below to get started.</p>}
        </div>
        <button type="button" className="cv-popup-add" onClick={addEditingEntry}><Plus size={16}/>{t("Add ")}{entryTypes[editor]?.toLowerCase()}</button>
      </>}
    </Modal>
  </div>;
}
