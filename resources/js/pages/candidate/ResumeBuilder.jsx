import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React,{useEffect,useRef,useState}from'react';
import axios from'axios';
import{UserRound,Crop,Download,Printer,Camera,Save,CheckCircle2,FileText,ArrowUpRight,Plus,Trash2,ChevronUp,ChevronDown,Pencil,BriefcaseBusiness,GraduationCap}from'lucide-react';
import{Link,useNavigate}from'react-router-dom';
import{PageHead,Modal}from'../../components/UI';
import{useToast}from'../../App';
import './resume-builder.css';
import {ResumeEducationModal} from './ProfileEducation.jsx';


const text=value=>Array.isArray(value)?value.map(text).filter(Boolean).join(', '):String(value??'').trim();
const splitSkills=value=>Array.isArray(value)?value.map(text).filter(Boolean):text(value).split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
const entryTypes={work:'Work experience',internship:'Internship',training:'Training'};
const textSections={
  objective:['Career objective','Describe the role you want and how you can contribute in one sentence.'],
  summary:['Profile summary','Highlight your experience, strengths and achievements in two or three lines.'],
  skills:['Skills','Separate each skill with a comma.'],
};
const defaultCrop={zoom:100,x:50,y:50};

function PhotoCrop({src,value,onChange}){
  const {t}=useTranslation();
  const [ratio,setRatio]=useState(1);
  const width=value.zoom*Math.max(1,ratio),height=value.zoom*Math.max(1,1/ratio);
  return <div className="cv-crop">
    <div><img alt={t('Photo crop preview')} src={src} onLoad={({target})=>setRatio(target.naturalWidth/target.naturalHeight)}
      style={{width:width+'%',height:height+'%',left:(100-width)*value.x/100+'%',top:(100-height)*value.y/100+'%'}}/></div>
    {[['zoom','Zoom',100,300],['x','Horizontal position',0,100],['y','Vertical position',0,100]].map(([key,label,min,max])=>
      <label key={key}>{t(label)}<input type="range" min={min} max={max} value={value[key]}
        disabled={(key==='x'&&width===100)||(key==='y'&&height===100)}
        onChange={e=>onChange({...value,[key]:Number(e.target.value)})}/></label>)}
    <button type="button" className="btn ghost" onClick={()=>onChange(defaultCrop)}>{t('Reset crop')}</button>
  </div>;
}

const blankEntry=(type='work')=>({id:crypto.randomUUID(),type,role:'',organization:'',location:'',start:'',end:'',current:false,details:''});
const hasEntryContent=entry=>['role','organization','location','details','start','end'].some(key=>text(entry[key]));
const profileEntries=candidate=>{
  const entries=[];
  if([candidate.experience_details,candidate.recent_company,candidate.work_started_month].some(text))entries.push({...blankEntry('work'),role:'',organization:text(candidate.recent_company),start:text(candidate.work_started_month),details:text(candidate.experience_details)});
  if(candidate.training_linked&&[candidate.training_course,candidate.training_center,candidate.training_partner].some(text))entries.push({...blankEntry('training'),role:text(candidate.training_course),organization:[candidate.training_center,candidate.training_partner].map(text).filter((x,i,a)=>x&&a.indexOf(x)===i).join(' | '),end:text(candidate.batch_end_date).slice(0,7),details:text(candidate.training_status)});
  return entries;
};

export default function ResumeBuilder(){
  const {t,intlLocale} = useTranslation();
  const toast=useToast(),navigate=useNavigate(),paper=useRef();
  const[profile,setProfile]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const[photo,setPhoto]=useState(false),[template,setTemplate]=useState('professional'),[accent,setAccent]=useState('#233c50');
  const[entries,setEntries]=useState([]),[preview,setPreview]=useState(''),[previewError,setPreviewError]=useState('');
  const[editor,setEditor]=useState(null),[editingEntries,setEditingEntries]=useState([]),[editingText,setEditingText]=useState(''),[openEntry,setOpenEntry]=useState(null);
  const[summary,setSummary]=useState(''),[skillsText,setSkillsText]=useState(''),[printing,setPrinting]=useState(false);
  const [extra,setExtra]=useState({objective:'',fatherName:'',showBirthDate:false,crop:defaultCrop});
  const [editingExtra,setEditingExtra]=useState(extra);
  const loadProfile=()=>{
    setLoading(true);setError('');
    axios.get('/candidate-api/profile/details').then(({data})=>{
      const candidate=data.candidate;
      setProfile(candidate);setEntries(profileEntries(candidate));setSkillsText(splitSkills(candidate.skills).join(', '));
      setPhoto(Boolean(candidate.photo_consent&&candidate.photo_added));
      try{
        const draft=candidate.resume_settings||JSON.parse(localStorage.getItem('resume-draft:'+candidate.candidate_code)||'null');
        if(draft){
          setExtra({objective:text(draft.objective),fatherName:text(draft.fatherName),showBirthDate:Boolean(draft.showBirthDate),crop:draft.crop||defaultCrop});
          if(typeof draft.photo==='boolean')setPhoto(draft.photo);if(Array.isArray(draft.entries))setEntries(draft.entries.filter(e=>e&&(entryTypes[e.type]||e.type==='course')).map(e=>({...blankEntry(e.type==='course'?'training':e.type),manual:e.type==='course',role:text(e.role),organization:text(e.organization),location:text(e.location),start:/^\d{4}-\d{2}$/.test(e.start)?e.start:'',end:/^\d{4}-\d{2}$/.test(e.end)?e.end:'',current:Boolean(e.current),details:text(e.details)})));setSummary(text(draft.summary));setSkillsText(text(draft.skillsText));setTemplate(['professional','classic','compact'].includes(draft.template)?draft.template:'professional');setAccent(/^#[0-9a-f]{6}$/i.test(draft.accent)?draft.accent:'#233c50');}
      }catch{}
    }).catch(error=>{
      if(error.response?.status===401)navigate('/login',{replace:true});
      else setError('Your resume details could not be loaded. Please try again.');
    }).finally(()=>setLoading(false));
  };
  useEffect(()=>{loadProfile()},[]);
  const settings=(overrides={})=>({
    summary,skillsText,template,accent,photo,...extra,...overrides,
    entries:(overrides.entries||entries).map(({manual,...entry})=>
      entry.type==='training'&&manual?{...entry,type:'course'}:entry),
  });
  useEffect(()=>{
    if(!profile)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      axios.post('/candidate-api/resume/preview',settings(),{signal:controller.signal,responseType:'text'})
        .then(({data})=>{setPreview(data);setPreviewError('');})
        .catch(error=>{if(error.code!=='ERR_CANCELED')setPreviewError('Resume preview could not be loaded. Please try again.');});
    },200);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[profile,extra,summary,skillsText,template,accent,photo,entries]);
  const persist=async(overrides={})=>{
    const draft=settings(overrides);
    await axios.put('/candidate-api/resume',draft);
    try{localStorage.setItem('resume-draft:'+profile.candidate_code,JSON.stringify(draft));}catch{}
  };
  const openEditor=(type,add=false)=>{
    setEditor(type);
    setEditingExtra(extra);
    if(textSections[type]){setEditingText({objective:extra.objective,summary,skills:skillsText}[type]);return;}
    if(!entryTypes[type])return;
    const items=visibleEntries.filter(entry=>entry.type===type).map(entry=>({...entry}));
    if(add||!items.length){const entry={...blankEntry(type),manual:true};items.push(entry);setOpenEntry(entry.id);}else setOpenEntry(items[0].id);
    setEditingEntries(items);
  };
  const addEditingEntry=()=>{const entry={...blankEntry(editor),manual:true};setEditingEntries(items=>[...items,entry]);setOpenEntry(entry.id);};
  const updateEntry=(id,key,value)=>setEditingEntries(items=>items.map(item=>item.id===id?{...item,[key]:value,...(key==='current'&&value?{end:''}:{})}:item));
  const moveEntry=(index,direction)=>setEditingEntries(items=>{const next=[...items];[next[index],next[index+direction]]=[next[index+direction],next[index]];return next;});
  const editorInvalidDates=editingEntries.some(entry=>!entry.current&&entry.start&&entry.end&&entry.end<entry.start);
  const applyEditor=async()=>{
    if(entryTypes[editor]&&editorInvalidDates)return;
    const changes=entryTypes[editor]
      ? {entries:[...entries.filter(entry=>entry.type!==editor||!visibleEntries.includes(entry)),...editingEntries.filter(hasEntryContent)]}
      : editor==='summary'?{summary:editingText}
      : editor==='skills'?{skillsText:editingText}
      : editor==='objective'?{objective:editingText}:editingExtra;
    try{await persist(changes);}
    catch{toast(t('Resume changes could not be saved. Please try again.'));return;}
    if(changes.entries)setEntries(changes.entries);
    else if(editor==='summary')setSummary(editingText);
    else if(editor==='skills')setSkillsText(editingText);
    else setExtra({...extra,...changes});
    toast(t('Resume changes saved to your account'));
    setEditor(null);
  };
  const invalidDates=entries.some(entry=>!entry.current&&entry.start&&entry.end&&entry.end<entry.start);
  const saveDraft=async()=>{
    if(invalidDates){toast(t('Please correct the end dates before saving.'));return;}
    try{await persist();toast(t('Resume saved to your account'));}
    catch{toast(t('Resume could not be saved. Please try again.'));}
  };
  const printResume=async()=>{
    if(printing||invalidDates||!preview||previewError)return;
    setPrinting(true);
    try{await persist();await paper.current.contentDocument.fonts.ready;paper.current.contentWindow.focus();paper.current.contentWindow.print();}
    catch{toast(t('Resume could not be prepared. Please try again.'));}
    finally{setPrinting(false);}
  };
  const downloadResume=async()=>{
    if(printing||invalidDates)return;
    setPrinting(true);
    try{
      const {data}=await axios.post('/candidate-api/resume/download',settings(),{responseType:'blob'});
      const url=URL.createObjectURL(data),link=document.createElement('a');
      link.href=url;link.download=profile.candidate_code+'-resume.pdf';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch{toast(t('PDF could not be downloaded. Please try again.'));}
    finally{setPrinting(false);}
  };
  if(loading)return <LoadingSkeleton label={t("Loading your resume details...")}/>;
  if(error)return <div role="alert"><p>{t(error)}</p><button className="btn ghost" onClick={loadProfile}>{t("Try again")}</button></div>;
  const skills=splitSkills(skillsText);
  const visibleEntries=entries.filter(entry=>entry.type!=='training'||entry.manual||profile.training_linked);
  const sectionTitles={...entryTypes,personal:'Personal details',crop:'Crop photo'};
  const birthDate=profile.date_of_birth&&new Intl.DateTimeFormat(intlLocale,{dateStyle:'medium'}).format(new Date(profile.date_of_birth+'T00:00:00'));
  const checks=[['Contact',Boolean(text(profile.whatsapp)||text(profile.email))],['Education',Boolean(text(profile.qualification))],['Skills',skills.length>0],['Introduction',Boolean(text(summary)||text(extra.objective))]];
  return <div className="cv-builder-page">
    <PageHead kicker={t("YOUR NEXT OPPORTUNITY")} title={t('Resume builder')} sub={t('For one page, choose a career objective or a profile summary and keep each entry brief.')}>
      <button className="btn ghost" disabled={printing||invalidDates||!preview||Boolean(previewError)} onClick={printResume}><Printer/>{t("Print")}</button>
      <button className="btn primary" disabled={printing||invalidDates} onClick={downloadResume}><Download/>{t(printing?'Preparing...':'Save as PDF')}</button>
    </PageHead>
    <div className="cv-workspace">
      <aside className="cv-controls">
        <section><span className="cv-control-kicker">{t("MAKE IT YOURS")}</span><h3>{t("Resume settings")}</h3><p>{t("Your profile details are filled in automatically.")}</p><Link className="cv-profile-link" to="../profile">{t("Update profile details")}<ArrowUpRight size={15}/></Link></section>
        <section className="cv-section-menu"><h3>{t("Resume sections")}</h3><p>{t("Choose a section to add or edit details.")}</p>
          {[
            ['objective','Career objective',FileText,t(text(extra.objective)?'Added':'Optional')],
            ['summary','Profile summary',FileText,t(text(summary)?'Added':'Optional')],
            ['skills','Skills',CheckCircle2,t('Skills added: {count}',{count:skills.length})],
            ['education','Education',GraduationCap,t(profile.qualification || 'Optional')],
            ...Object.entries(entryTypes).map(([type,label])=>[type,label,type==='training'?GraduationCap:BriefcaseBusiness,t('Entries: {count}',{count:visibleEntries.filter(e=>e.type===type&&hasEntryContent(e)).length})]),
            ['personal','Personal details',UserRound,t(extra.fatherName||(extra.showBirthDate&&birthDate)?'Added':'Optional')],
          ].map(([type,label,Icon,meta])=><div className="cv-menu-row" key={type}>
            <button type="button" className="cv-menu-label" onClick={()=>openEditor(type)}><Icon size={17}/><span><b>{t(label)}</b><small>{meta}</small></span></button>
            <button type="button" className="cv-menu-icon" aria-label={t('Edit {section}',{section:t(label)})} title={t('Edit {section}',{section:t(label)})} onClick={()=>openEditor(type)}><Pencil size={15}/></button>
            {entryTypes[type]&&<button type="button" className="cv-menu-icon" aria-label={t('Add {section}',{section:t(label)})} title={t('Add {section}',{section:t(label)})} onClick={()=>openEditor(type,true)}><Plus size={16}/></button>}
          </div>)}
        </section>
        <section><h3>{t("Layout")}</h3><div className="cv-layout-options">{['professional','classic','compact'].map(x=><button key={x} className={template===x?'selected':''} onClick={()=>setTemplate(x)} aria-pressed={template===x}><FileText size={19}/><span>{t(x)}</span>{template===x&&<CheckCircle2 size={15}/>}</button>)}</div></section>
        <section><h3>{t("Accent")}</h3><div className="cv-colors">{['#233c50','#176f63','#315be8','#5b436c','#282828'].map(c=><button key={c} aria-label={t('Use {color} accent',{color:c})} aria-pressed={accent===c} style={{background:c}} className={accent===c?'selected':''} onClick={()=>setAccent(c)}/>)}</div></section>
        {profile.photo_added&&profile.photo_consent&&<section><label className="cv-photo-toggle"><Camera size={18}/><span>{t('Include profile photo')}</span><input type="checkbox" checked={photo} onChange={e=>setPhoto(e.target.checked)}/></label>
          {photo&&<button className="btn ghost" onClick={()=>openEditor('crop')}><Crop size={16}/>{t('Crop photo')}</button>}</section>}
        <button className="btn ghost block" onClick={saveDraft}><Save size={16}/>{t("Save resume")}</button>
        <p className="cv-local-note">{t("Saved resume details and design are used when employers download your generated resume.")}</p>
      </aside>
      <main className="cv-preview-area">
        <div className="cv-preview-toolbar"><span>{t("RESUME PREVIEW")}</span><span>A4 / {t(template)}</span></div>
        <div className="cv-paper-scroll">
          {previewError&&<p role="alert">{t(previewError)}</p>}
          <iframe ref={paper} title={t("Resume preview")} className="cv-document-frame" srcDoc={preview} sandbox="allow-same-origin allow-modals" />
        </div>
        <div className="cv-completeness"><div>{checks.map(([label,complete])=><span key={label} className={complete?'complete':''}><CheckCircle2 size={14}/>{t(label)}</span>)}</div><p>{t("Empty sections are left out. Save as PDF downloads the same resume shown in the preview.")}</p></div>
      </main>
    </div>
    {editor==='education'&&<ResumeEducationModal profile={profile} onClose={()=>setEditor(null)}
      onSaved={candidate=>{setProfile(candidate);setPreview('');setEditor(null);toast(t('Profile changes saved'));}}/>}
    <Modal open={Boolean(editor)&&editor!=='education'} onClose={()=>setEditor(null)} title={t(textSections[editor]?.[0]||sectionTitles[editor]||'Resume section')}
      sub={t(textSections[editor]?.[1]||(editor==='personal'?'Only include personal details if the employer requests them.':editor==='crop'?'Zoom in and adjust the photo for this resume only.':'Add, edit or remove entries. Save changes to update your resume.'))} className="cv-manage-modal" footer={<><button type="button" className="btn ghost" onClick={()=>setEditor(null)}>{t("Cancel")}</button><button type="button" className="btn primary" disabled={Boolean(entryTypes[editor])&&editorInvalidDates} onClick={applyEditor}><CheckCircle2 size={16}/>{t("Save changes")}</button></>}>
      {editor==='crop'?<PhotoCrop src={profile.photo_url} value={editingExtra.crop} onChange={crop=>setEditingExtra({...editingExtra,crop})}/>
      :editor==='personal'?<div className="cv-entry-form">
        <label>{t('Father’s name')}<input maxLength={120} value={editingExtra.fatherName} onChange={e=>setEditingExtra({...editingExtra,fatherName:e.target.value})}/></label>
        {birthDate?<label className="cv-current-entry"><input type="checkbox" checked={editingExtra.showBirthDate} onChange={e=>setEditingExtra({...editingExtra,showBirthDate:e.target.checked})}/>{t('Include date of birth ({date})',{date:birthDate})}</label>
          :<Link to="../profile">{t('Add your date of birth in your profile')}</Link>}
      </div>
      :textSections[editor]?<label className="cv-popup-text-label">{t(textSections[editor][0])}<textarea className="cv-popup-text" rows={editor==='summary'?5:3} maxLength={editor==='objective'?350:5000} value={editingText} onChange={e=>setEditingText(e.target.value)}/></label>:<>
        <div className="cv-popup-list">
          {editingEntries.map((entry,index)=><div className="cv-entry-editor" key={entry.id}>
            <div className="cv-popup-entry-heading"><button type="button" aria-expanded={openEntry===entry.id} onClick={()=>setOpenEntry(openEntry===entry.id?null:entry.id)}><span><b>{entry.role||entry.organization||t('New entry')}</b>{entry.role&&entry.organization&&<small>{entry.organization}</small>}</span><Pencil size={16}/></button></div>
            {openEntry===entry.id&&<>
            <div className="cv-entry-form">
              <label>{t(entry.type==='training'?'Course / programme':'Job title / role')}<input value={entry.role} placeholder={t(entry.type==='training'?'e.g. CNC machine operation':'e.g. Warehouse assistant')} onChange={e=>updateEntry(entry.id,'role',e.target.value)}/></label>
              <label>{t(entry.type==='training'?'Institute / training center':'Company / organization')}<input value={entry.organization} placeholder={t("Organization name")} onChange={e=>updateEntry(entry.id,'organization',e.target.value)}/></label>
              <label>{t("Location ")}<small>{t("(optional)")}</small><input value={entry.location} placeholder={t("City, state")} onChange={e=>updateEntry(entry.id,'location',e.target.value)}/></label>
              <label>{t("Start month")}<input type="month" value={entry.start} max={!entry.current&&entry.end?entry.end:undefined} onChange={e=>updateEntry(entry.id,'start',e.target.value)}/></label>
              <label>{t("End month")}<input type="month" disabled={entry.current} min={entry.start||undefined} value={entry.end} onChange={e=>updateEntry(entry.id,'end',e.target.value)}/></label>
              <label className="cv-current-entry"><input type="checkbox" checked={entry.current} onChange={e=>updateEntry(entry.id,'current',e.target.checked)}/>{t(entry.type==='training'?'Currently attending':entry.type==='internship'?'Currently interning here':'Currently working here')}</label>
              {!entry.current&&entry.start&&entry.end&&entry.end<entry.start&&<p className="cv-entry-error" role="alert">{t("End month must be on or after start month.")}</p>}
              <label className="cv-entry-description">{t(entry.type==='training'?'Practical learning / projects':'Responsibilities / achievements')}<textarea rows={4} value={entry.details} placeholder={t("One point per line. Describe your actual work or learning.")} onChange={e=>updateEntry(entry.id,'details',e.target.value)}/></label>
              <div className="cv-entry-actions"><button type="button" aria-label={t("Move entry up")} disabled={index===0} onClick={()=>moveEntry(index,-1)}><ChevronUp size={16}/></button><button type="button" aria-label={t("Move entry down")} disabled={index===editingEntries.length-1} onClick={()=>moveEntry(index,1)}><ChevronDown size={16}/></button><button type="button" className="cv-remove-entry" onClick={()=>setEditingEntries(items=>items.filter(item=>item.id!==entry.id))}><Trash2 size={14}/>{t("Remove entry")}</button></div>
            </div>
            </>}
          </div>)}
          {!editingEntries.length&&<p className="cv-popup-empty">{t("No entries yet. Add one below to get started.")}</p>}
        </div>
        <button type="button" className="cv-popup-add" onClick={addEditingEntry}><Plus size={16}/>{t('Add {section}',{section:t(entryTypes[editor]||'Resume section')})}</button>
      </>}
    </Modal>
  </div>;
}
