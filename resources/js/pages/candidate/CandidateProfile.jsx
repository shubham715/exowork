import {WorkspaceAction} from '../../components/WorkspaceUI.jsx';
import ProfilePassword from '../../components/ProfilePassword.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import SkillsSelect from '../../components/SkillsSelect.jsx';
import RegistrationSelect from '../../components/RegistrationSelect.jsx';
import {skillsForIndustry} from '../../features/auth/candidate-skills.mjs';
import {educationFields} from '../../features/auth/education.mjs';
import SelectOther from '../../components/SelectOther.jsx';
import React,{useEffect,useMemo,useState}from'react';
import axios from'axios';
import{Camera,MapPin,LocateFixed,ShieldCheck,Pencil,CheckCircle2,EyeOff,Save,X,BriefcaseBusiness,GraduationCap,Phone,LoaderCircle,ArrowRight,Languages}from'lucide-react';
import{PageHead,Status}from'../../components/UI';
import{useToast}from'../../App';
import{useNavigate,useLocation}from'react-router-dom';

const optionsFor=(masters,key)=>masters?.[key]||[];
const displayValue=(key,value)=>{
  if(Array.isArray(value))return value.join(', ')||'Not provided';
  if(key==='expected_monthly_salary'&&value)return `\u20B9${Number(value).toLocaleString('en-IN')}`;
  return value===0?0:value||'Not provided';
};
const preferredLocations=value=>Array.isArray(value)?value.join('; '):'';
const skillNames=value=>(value||'').split(',').map(name=>name.trim()).filter(Boolean);
const matchingSkills=(choices,value)=>{
  const names=new Set(skillNames(value).map(name=>name.toLowerCase()));
  return choices.filter(skill=>names.has(skill.name.toLowerCase()));
};

export default function CandidateProfile(){
  const {t} = useTranslation();
  const toast=useToast(),nav=useNavigate(),location=useLocation();
  const[profile,setProfile]=useState(null),[form,setForm]=useState({}),[masters,setMasters]=useState(null),[districts,setDistricts]=useState([]);
  const[edit,setEdit]=useState(false),[saving,setSaving]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState('');
  useEffect(()=>{let active=true;Promise.all([axios.get('/candidate-api/profile/details'),axios.get('/api/master-data')]).then(([profileResponse,masterResponse])=>{if(!active)return;const candidate=profileResponse.data.candidate;setProfile(candidate);setForm({...candidate});setMasters(masterResponse.data)}).catch(error=>{if(!active)return;if(error.response?.status===401)nav('/login',{replace:true});else setMessage('Your profile could not be loaded. Please try again.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[nav]);
  const stateOption=masters?.states?.find(x=>x.id===Number(form.state_id));
  useEffect(()=>{let active=true;if(!stateOption){setDistricts([]);return()=>{active=false}}axios.get(`/api/master-data/states/${encodeURIComponent(stateOption.slug)}/districts`).then(({data})=>{if(active)setDistricts(data.districts||[])}).catch(()=>{if(active)setDistricts([])});return()=>{active=false}},[stateOption?.slug]);
  const set=(key,value)=>setForm(current=>({...current,[key]:value}));
  const strength=useMemo(()=>{if(!profile)return 0;const values=[profile.full_name,profile.whatsapp,profile.gender,profile.qualification,profile.current_location,profile.skills,profile.experience_type,profile.experience_type==='Fresher'||profile.expected_monthly_salary,profile.preferred_industry,profile.languages?.length||null];return Math.round(values.filter(value=>Array.isArray(value)?value.length:Boolean(String(value??'').trim())).length/values.length*100)},[profile]);
  const stateChoices=optionsFor(masters,'states'),qualificationChoices=optionsFor(masters,'qualifications'),experienceChoices=optionsFor(masters,'experience_levels'),industryChoices=optionsFor(masters,'industries');
  const industry=industryChoices.find(option=>option.id===Number(form.industry_option_id))
    ?? industryChoices.find(option=>option.name===form.preferred_industry);
  const skillChoices=skillsForIndustry(masters,industry?.name);
  const selectedSkills=matchingSkills(skillChoices,form.skills).map(skill=>skill.id);
  const changeIndustry=name=>{
    const next=industryChoices.find(option=>option.name===name);
    setForm(current=>({...current,industry_option_id:next.id,preferred_industry:next.name,
      skills:matchingSkills(skillsForIndustry(masters,name),current.skills).map(skill=>skill.name).join(', ')}));
  };
  const submit=async()=>{
    const personal = edit === 'personal-contact';
    if (form.email && form.email !== profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setMessage('Enter a valid email address.');
      document.querySelector('.candidate-profile-page input[type=email]')?.focus();
      return;
    }
    const skillsChanged=form.skills!==profile.skills||form.preferred_industry!==profile.preferred_industry;
    if(skillsChanged&&!selectedSkills.length){setMessage('Select at least one skill for your preferred industry.');return;}
    setSaving(true);setMessage('');
    try{
      const qualification=qualificationChoices.find(x=>x.id===Number(form.qualification_option_id));
      const experience=experienceChoices.find(x=>x.id===Number(form.experience_level_option_id));
      const languages=(Array.isArray(form.languages)?form.languages:[]).map(x=>String(x).trim()).filter(Boolean);
      const languageIds=languages.map(name=>optionsFor(masters,'languages').find(x=>x.name.toLowerCase()===name.toLowerCase())?.id).filter(Boolean);
      const nameParts=(form.full_name||'').trim().split(/\s+/);
      const payload={...form,first_name:nameParts[0]||'',last_name:nameParts.slice(1).join(' '),...(skillsChanged?{skill_option_ids:selectedSkills}:{}),qualification:qualification?.name||form.qualification,qualification_option_id:qualification?.id||form.qualification_option_id,experience_type:experience?.name||form.experience_type,experience_level_option_id:experience?.id||form.experience_level_option_id,preferred_industry:industry?.name||form.preferred_industry,industry_option_id:industry?.id||form.industry_option_id,languages,language_option_ids:languageIds,preferred_locations:Array.isArray(form.preferred_locations)?form.preferred_locations:[],district_is_custom:Boolean(form.district_is_custom),district_id:form.district_is_custom?null:form.district_id};
      const changes = Object.fromEntries(['email','alternate_mobile','gender','date_of_birth'].filter(key=>form[key]!==profile[key]).map(key=>[key,form[key]]));
      if(form.email===profile.email) delete payload.email;
      if(form.full_name!==profile.full_name) Object.assign(changes,{first_name:payload.first_name,last_name:payload.last_name});
      const{data}=await axios.patch('/candidate-api/profile',personal?{section:'personal',...changes}:payload);setProfile(data.candidate);finishEdit(data.candidate);toast(t('Profile changes saved'));
    }catch(error){const errors=error.response?.data?.errors||{};const detail=Object.values(errors).flat().join(' ');setMessage(detail||error.response?.data?.message||'Profile changes could not be saved. Please try again.')}finally{setSaving(false)}
  };
  const editing=id=>edit===id;
  const fieldSection={preferred_locations:'job-preferences',relocation_preference:'job-preferences',expected_monthly_salary:'job-preferences',availability:'job-preferences',preferred_industry:'skills-languages',skills:'skills-languages',languages:'skills-languages',experience_type:'work-experience',experience_details:'work-experience',recent_company:'work-experience',work_started_month:'work-experience',qualification:'education-training',full_name:'personal-contact',first_name:'personal-contact',last_name:'personal-contact',whatsapp:'personal-contact',email:'personal-contact',alternate_mobile:'personal-contact',gender:'personal-contact',age:'personal-contact',date_of_birth:'personal-contact',state:'my-locations',district:'my-locations',current_location:'my-locations',permanent_location:'my-locations'};
  const field=(label,key,type='text',choices=null,wide=false,readOnly=false)=>{
    const personal=fieldSection[key]==='personal-contact';
    const value=displayValue(key,form[key]);
    return <label className={wide?'wide':''} key={key}>{personal?t(label):label}{editing(fieldSection[key])&&!readOnly?(choices?<select value={form[key]??''} onChange={e=>set(key,e.target.value)}><option value="">{personal?t('Select'):t("Select ")+label.toLowerCase()}</option>{choices.map(choice=><option key={choice.id??choice} value={choice.id??choice}>{personal?t(choice):choice.name??choice}</option>)}</select>:<input type={type} name={key} autoComplete={key==='email'?'email':undefined} value={displayValue(key,form[key])==='Not provided'?'':Array.isArray(form[key])?form[key].join(', '):form[key]??''} placeholder={personal?undefined:`Enter ${label.toLowerCase()}`} readOnly={readOnly} onChange={e=>!readOnly&&set(key,e.target.value)}/>):<b>{personal&&(key==='gender'||value==='Not provided')?t(value):value}</b>}</label>;
  };
  if(loading)return <LoadingSkeleton label={t("Loading your profile…")}/>;
  if(!profile)return <div className="profile-error">{message||t("Your profile is unavailable.")}</div>;
  const trainingLinked=profile.training_linked;
  const educationTitle=t(trainingLinked?'Education & training':'Education');
  const status=profile.availability==='Yes'?'Available for work':trainingLinked&&profile.availability==='Available after training'?'Available after training':'Not currently available';
  const availabilityOptions=trainingLinked?['Yes','No','Available after training']:['Yes','No'];
  const sectionElement=id=>document.getElementById(id)?.closest('section');
  function startEdit(id){
    setEdit(id);
    requestAnimationFrame(()=>sectionElement(id)?.querySelector('input:not([readonly]),select,textarea')?.focus());
  }
  function finishEdit(record){
    setForm({...record});
    setMessage('');
    setEdit(false);
    requestAnimationFrame(()=>sectionElement(edit)?.querySelector('.profile-section-edit')?.focus({preventScroll:true}));
  }
  const sectionHead=(id,title,description)=><>
    <header>
      <div><h3 id={id}>{title}</h3>{description&&<p>{description}</p>}</div>
      <div className="profile-section-actions">
        {editing(id)?<>
          <WorkspaceAction icon={Save} disabled={saving} onClick={submit}>{saving?t('Saving…'):t('Save')}</WorkspaceAction>
          <WorkspaceAction variant="secondary" icon={X} disabled={saving} onClick={()=>finishEdit(profile)}>{t('Cancel')}</WorkspaceAction>
        </>:<>
          {id==='personal-contact'&&<ProfilePassword modal initiallyOpen={location.hash==='#password'} onDismiss={()=>{if(location.hash==='#password')nav(location.pathname,{replace:true})}}/>}
          <WorkspaceAction className="profile-section-edit" variant="secondary" icon={Pencil} disabled={Boolean(edit)} onClick={()=>startEdit(id)}>
            {t('Edit')}<span className="profile-sr-only"> {title}</span>
          </WorkspaceAction>
        </>}
      </div>
    </header>
    {editing(id)&&message&&<div className="profile-error" role="alert">{t(message)}</div>}
  </>;
  return <div className="candidate-profile-page">
    <PageHead title={t("My Profile")} sub="Keep your information accurate to improve job matches."/>
    <div className="profile-layout"><aside className="profile-identity-column"><section className="candidate-profile-cover">
      <div className="candidate-photo"><div className="photo-person">{profile.photo_url?<img src={profile.photo_url} alt={t("Profile")} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:profile.initials||`${profile.first_name?.[0]||''}${profile.last_name?.[0]||''}`}</div></div>
      <div><Status tone={status==='Not currently available'?'pending':'active'}>{t(status)}</Status><h2>{profile.full_name||t("My profile")}</h2><p>{profile.candidate_code} · {profile.preferred_industry||t("Candidate profile")}</p><span><MapPin/>{[...new Set([profile.current_location,profile.district,profile.state].filter(Boolean))].join(', ')||t("Location not provided")}</span></div>
      <div className="cover-score"><div><span>{t("Profile completeness")}</span><b>{strength}%</b></div><progress value={strength} max="100" aria-label={t("Profile completeness")}/><small>{t("Keep your details up to date for better matches.")}</small></div>
    </section>
    <div className="profile-sidebar">
      <section className="panel profile-navigation"><header><div><h3>{t("Your profile at a glance")}</h3><p>{t("Jump to the details you want to update.")}</p></div></header><nav aria-label={t("Profile sections")}>{[['personal-contact',t('Personal details')],['job-preferences','Job preferences'],['skills-languages','Skills & languages'],['work-experience','Work experience'],['education-training',educationTitle],['my-locations','My locations'],['privacy-communication','Privacy & communication']].map(([id,label],index)=><a key={id} href={`#${id}`}><span>{String(index+1).padStart(2,'0')}</span>{label}<ArrowRight size={14}/></a>)}</nav></section>
      <section className="panel profile-activity"><header><div><h3>{t("My career activity")}</h3><p>{t("Take the next step in your job search.")}</p></div></header>{[['/candidate/opportunities','Job opportunities','Explore jobs that suit you',BriefcaseBusiness],['/candidate/interests','My job interests','Follow the jobs you are interested in',CheckCircle2],['/candidate/interviews','My interviews','View interview updates',Phone],['/candidate/consent','Job interest & consent','Review your placement preferences',ShieldCheck]].map(([path,title,description,Icon])=><button key={path} onClick={()=>nav(path)}><Icon/><span><b>{title}</b><small>{description}</small></span><ArrowRight/></button>)}</section>
    </div></aside>
    <div className="profile-workspace">
    <div className="profile-sections">
      <section className="panel" aria-labelledby="personal-contact">{sectionHead('personal-contact',t('Personal details'))}<div className="panel-body profile-field-grid">
        {field('Full name','full_name')}{field('WhatsApp mobile','whatsapp','text',null,false,true)}{field('Email address','email','email')}{field('Alternate mobile','alternate_mobile')}{field('Gender','gender','text',['Female','Male','Other','Prefer not to say'])}{field('Date of birth','date_of_birth','date')}

      </div></section>
      <section className="panel" aria-labelledby="job-preferences">{sectionHead('job-preferences','Job preferences','Where and how you want to work',BriefcaseBusiness)}<div className="panel-body profile-field-grid">
        {editing('job-preferences')?<label className="wide">{t("Preferred job locations")}<textarea placeholder={t("Enter preferred locations separated by semicolons")} rows="2" value={preferredLocations(form.preferred_locations)} onChange={e=>set('preferred_locations',e.target.value.split(';').map(x=>x.trim()).filter(Boolean))}/><small>{t("Separate locations with semicolons.")}</small></label>:field('Preferred job locations','preferred_locations','text',null,true)}
        {editing('job-preferences')?<label>{t("Willing to relocate")}<select value={form.relocation_preference??''} onChange={e=>set('relocation_preference',e.target.value)}><option value="">{t('Select')}</option>{['No','Yes - within district','Yes - within state','Yes - anywhere in India'].map(x=><option key={x} value={x}>{t(x)}</option>)}</select></label>:field('Willing to relocate','relocation_preference')}
        {field('Expected monthly salary','expected_monthly_salary','number')}
        <label>{t('Available for job')}{editing('job-preferences')?<select value={form.availability??''} onChange={e=>set('availability',e.target.value)}>
          {!trainingLinked&&form.availability==='Available after training'&&<option value="Available after training" disabled>{t('Not currently available')}</option>}
          {availabilityOptions.map(value=><option key={value} value={value}>{t(value)}</option>)}
        </select>:<b>{t(!trainingLinked&&form.availability==='Available after training'?'Not currently available':form.availability||'Not provided')}</b>}</label>

      </div></section>
      <section className="panel" aria-labelledby="skills-languages">{sectionHead('skills-languages','Skills & languages','Your strengths and the languages you know',Languages)}<div className="panel-body profile-field-grid">
        {editing('skills-languages')?<>
          <div className="wide profile-industry-field"><RegistrationSelect name="preferred_industry" label={t("Preferred industry")} value={industry?.name||''} options={industryChoices.map(option=>option.name)} onChange={changeIndustry}/></div>
          <SkillsSelect options={skillChoices} value={selectedSkills} onChange={ids=>set('skills',skillChoices.filter(skill=>ids.includes(skill.id)).map(skill=>skill.name).join(', '))} disabled={!industry} industry={industry?.name}/>
        </>:<>{field('Preferred industry','preferred_industry','text',null,true)}<div className="wide profile-tags">{skillNames(form.skills).map(skill=><span key={skill}>{skill}</span>)}{!form.skills&&<p>{t("No skills added yet.")}</p>}</div></>}
        {editing('skills-languages')?<fieldset className="wide profile-language-options"><legend>{t("Languages")}</legend>{optionsFor(masters,'languages').map(language=><label key={language.id}><input type="checkbox" checked={(form.languages||[]).includes(language.name)} onChange={e=>set('languages',e.target.checked?[...(form.languages||[]),language.name]:(form.languages||[]).filter(x=>x!==language.name))}/>{language.name}</label>)}</fieldset>:field('Languages','languages','text',null,true)}

      </div></section>
      <section className="panel" aria-labelledby="work-experience">{sectionHead('work-experience','Work experience','Your experience level and work background',BriefcaseBusiness)}<div className="panel-body profile-field-grid">
{editing('work-experience')?<label>{t("Experience level")}<select value={form.experience_level_option_id??''} onChange={e=>set('experience_level_option_id',Number(e.target.value))}><option value="">{t("Select experience")}</option>{experienceChoices.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>:field('Experience level','experience_type')}{field('Recent / last company','recent_company')}{field('Started working','work_started_month','month')}{field('Role / work details','experience_details','text',null,true)}

      </div></section>
      <section className="panel" aria-labelledby="education-training">{sectionHead('education-training',educationTitle,t(trainingLinked?'Your qualification and registered training information':'Your qualification and education details'),GraduationCap)}<div className="panel-body profile-field-grid">
        {editing('education-training')?<label>{t("Highest qualification")}<select value={form.qualification_option_id??''} onChange={e=>{const next=qualificationChoices.find(x=>x.id===Number(e.target.value));setForm(current=>({...current,qualification_option_id:next?.id,qualification:next?.name,education_details:{}}))}}><option value="">{t("Select qualification")}</option>{qualificationChoices.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>:field('Highest qualification','qualification')}
{educationFields(form.qualification).map(item=><label key={item.key}>{item.label}{editing('education-training')?<input placeholder={`Enter ${item.label.toLowerCase()}`} value={form.education_details?.[item.key]||''} onChange={e=>set('education_details',{...form.education_details,[item.key]:e.target.value})}/>:<b>{form.education_details?.[item.key]||t("Not provided")}</b>}</label>)}
        {trainingLinked&&<>
          {(profile.training_partner||profile.training_center||profile.batch_code)&&<div className="wide profile-training-note"><GraduationCap size={18}/><span>{t("Training information is managed by your training center.")}</span></div>}
          {field(t('Training partner'),'training_partner','text',null,false,true)}{field(t('Training center'),'training_center','text',null,false,true)}{field(t('Actual batch code'),'batch_code','text',null,false,true)}{field(t('Training status'),'training_status','text',null,false,true)}{field(t('Batch end date'),'batch_end_date','text',null,false,true)}
        </>}
      </div></section>
      <section className="panel profile-resume-card"><header><div><h3>{t("Resume")}</h3><p>{t("Your saved profile details power your EXOWORK resume.")}</p></div><button className="btn ghost" onClick={()=>nav('/candidate/resume')}><GraduationCap size={16}/>{t("Manage resume")}</button></header></section>
      <section className="panel" aria-labelledby="my-locations">{sectionHead('my-locations','My locations','Your current address and permanent location',MapPin)}<div className="panel-body profile-field-grid">
        {editing('my-locations')?<><label>{t("State")}<SelectOther name="state" required value={form.state||''} onChange={e=>{const next=stateChoices.find(x=>x.name===e.target.value);setForm(current=>({...current,state_id:next?.id||null,state:e.target.value,district_id:null,district:'',district_is_custom:true}))}}><option value="">{t("Select state")}</option>{stateChoices.map(x=><option key={x.id} value={x.name}>{x.name}</option>)}</SelectOther></label><label>{t("District")}{form.district_is_custom?<><input value={form.district||''} onChange={e=>set('district',e.target.value)}/><button type="button" className="text-link" onClick={()=>setForm(current=>({...current,district_is_custom:false,district_id:'',district:''}))}>{t("Choose a listed district")}</button></>:<select value={form.district_id??''} onChange={e=>{if(e.target.value==='other')setForm(current=>({...current,district_id:null,district_is_custom:true,district:''}));else{const next=districts.find(x=>x.id===Number(e.target.value));setForm(current=>({...current,district_id:next?.id||'',district:next?.name||'',district_is_custom:false}))}}}><option value="">{t("Select district")}</option>{districts.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}<option value="other">{t("Other")}</option></select>}</label></>:<>{field('State','state')}{field('District','district')}</>}
        {field('Current location','current_location')}{field('Permanent location','permanent_location')}

      </div></section>
      <section className="panel" aria-labelledby="privacy-communication">{sectionHead('privacy-communication','Privacy & communication','Choose how we contact you and use your profile',ShieldCheck)}<div className="panel-body profile-field-grid">
{[['call_consent','Phone calls'],['sms_consent','SMS alerts'],['whatsapp_consent','WhatsApp messages'],['email_consent','Email updates']].map(([key,label])=><label key={key}>{label}<span>{editing('privacy-communication')?<input type="checkbox" checked={Boolean(form[key])} onChange={e=>set(key,e.target.checked)}/>:<b>{form[key]?t("Allowed"):t("Disabled")}</b>}</span></label>)}        {editing('privacy-communication')&&<div className="wide"><label className="switch"><input type="checkbox" checked={Boolean(form.photo_consent)} onChange={e=>set('photo_consent',e.target.checked)}/><i/></label><span>Allow authorized hiring teams to view an uploaded photo</span></div>}

      </div></section>
    </div>

    </div></div>
    <section className="profile-privacy-summary"><h3>Profile & document privacy</h3>    <div className="profile-control-strip">
      <div><span className="control-icon"><Camera/></span><div><b>{t("Profile photograph")}</b><small>{profile.photo_added?'A photograph is securely stored':profile.photo_consent?'Photo sharing allowed · no image uploaded':'No photograph uploaded'}</small></div><Status tone={profile.photo_consent?'active':'pending'}>{profile.photo_consent?'Sharing enabled':'Sharing disabled'}</Status></div>
      <div><span className="control-icon"><LocateFixed/></span><div><b>Location-assisted matching</b><small>{form.location_consent?'Enabled for nearby job suggestions':'Disabled · manual locations used'}</small></div>{editing('privacy-communication')&&<label className="switch"><input type="checkbox" checked={Boolean(form.location_consent)} onChange={e=>set('location_consent',e.target.checked)}/><i/></label>}</div>
      <div><span className="control-icon"><ShieldCheck/></span><div><b>Aadhaar capture</b><small>{profile.aadhaar_added?'Encrypted Aadhaar is on file · value hidden':'Not added · optional'}</small></div><Status tone="pending"><EyeOff/> Restricted</Status></div>
    </div>
</section>
  </div>;
}

