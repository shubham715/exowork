import ProfileIdentity from './ProfileIdentity.jsx';
import PreferredLocations from './PreferredLocations.jsx';
import {WorkspaceAction} from '../../components/WorkspaceUI.jsx';
import ProfilePassword from '../../components/ProfilePassword.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import SkillsSelect from '../../components/SkillsSelect.jsx';
import RegistrationSelect from '../../components/RegistrationSelect.jsx';
import {skillsForIndustry} from '../../features/auth/candidate-skills.mjs';
import {ProfileEducation,educationUpdate} from './ProfileEducation.jsx';
import WorkStatusCards from '../../components/WorkStatusCards.jsx';
import RecentWorkDetails from '../../components/RecentWorkDetails.jsx';
import GenderOptions from '../../components/GenderOptions.jsx';
import DateField from '../../components/DateField.jsx';
import {birthDateRange} from '../../components/date-utils.mjs';
import LocationStep from './LocationStep.jsx';
import {educationFields, specializationOptions} from '../../features/auth/education.mjs';
import React,{useEffect,useMemo,useState}from'react';
import axios from'axios';
import{Camera,MapPin,LocateFixed,ShieldCheck,Pencil,CheckCircle2,EyeOff,Save,X,BriefcaseBusiness,GraduationCap,Phone,ArrowRight,Languages}from'lucide-react';
import{PageHead,Status}from'../../components/UI';
import{useToast}from'../../App';
import{useNavigate,useLocation}from'react-router-dom';

const optionsFor=(masters,key)=>masters?.[key]||[];
const displayValue=(key,value,intlLocale)=>{
  if(Array.isArray(value))return value.join(', ')||'Not provided';
  if(key==='expected_monthly_salary'&&value)return `\u20B9${Number(value).toLocaleString(intlLocale)}`;
  return value===0?0:value||'Not provided';
};
const skillNames=value=>(value||'').split(',').map(name=>name.trim()).filter(Boolean);
const matchingSkills=(choices,value)=>{
  const names=new Set(skillNames(value).map(name=>name.toLowerCase()));
  return choices.filter(skill=>names.has(skill.name.toLowerCase()));
};

export default function CandidateProfile(){
  const {t,intlLocale} = useTranslation();
  const birthDates=useMemo(()=>birthDateRange(),[]);
  const [address,setAddress]=useState({});
  const [addressErrors,setAddressErrors]=useState({});
  const toast=useToast(),nav=useNavigate(),location=useLocation();
  const[profile,setProfile]=useState(null),[form,setForm]=useState({}),[masters,setMasters]=useState(null),[districts,setDistricts]=useState([]);
  const[edit,setEdit]=useState(false),[saving,setSaving]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState('');
  useEffect(()=>{let active=true;Promise.all([axios.get('/candidate-api/profile/details'),axios.get('/api/master-data')]).then(([profileResponse,masterResponse])=>{if(!active)return;const candidate=profileResponse.data.candidate;setProfile(candidate);setForm({...candidate});setMasters(masterResponse.data)}).catch(error=>{if(!active)return;if(error.response?.status===401)nav('/login',{replace:true});else setMessage('Your profile could not be loaded. Please try again.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[nav]);
  const stateOption=masters?.states?.find(x=>x.name===address.state);
  useEffect(()=>{let active=true;setDistricts([]);if(!stateOption){return()=>{active=false}}axios.get(`/api/master-data/states/${encodeURIComponent(stateOption.slug)}/districts`).then(({data})=>{if(active)setDistricts(data.districts||[])}).catch(()=>{if(active)setDistricts([])});return()=>{active=false}},[stateOption?.slug]);
  const set=(key,value)=>setForm(current=>({...current,[key]:value}));
  const strength=useMemo(()=>{if(!profile)return 0;const values=[profile.full_name,profile.whatsapp,profile.gender,profile.qualification,profile.current_location,profile.skills,profile.experience_type,profile.experience_type==='Fresher'||profile.expected_monthly_salary,profile.preferred_industry,profile.languages?.length||null];return Math.round(values.filter(value=>Array.isArray(value)?value.length:Boolean(String(value??'').trim())).length/values.length*100)},[profile]);
  const qualificationChoices=optionsFor(masters,'qualifications'),experienceChoices=optionsFor(masters,'experience_levels'),industryChoices=optionsFor(masters,'industries');
  const industry=industryChoices.find(option=>option.id===Number(form.industry_option_id))
    ?? industryChoices.find(option=>option.name===form.preferred_industry);
  const skillChoices=skillsForIndustry(masters,industry?.name);
  const selectedSkills=form.skill_option_ids??matchingSkills(skillChoices,form.skills).map(skill=>skill.id);
  const changeIndustry=name=>{
    const next=industryChoices.find(option=>option.name===name);
    setForm(current=>({...current,industry_option_id:next.id,preferred_industry:name,skill_option_ids:[]}));
  };
  const updateIdentity=fields=>{
    setProfile(current=>({...current,...fields}));
    setForm(current=>({...current,...fields}));
  };
  const submit=async()=>{
    const changes=keys=>Object.fromEntries(keys.filter(key=>form[key]!==profile[key]).map(key=>[key,form[key]]));
    let updates={section:edit};
    switch(edit){
      case 'personal-contact': {
        if(form.email && form.email!==profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())){
          setMessage('Enter a valid email address.');
          document.querySelector('.candidate-profile-page input[type=email]')?.focus();
          return;
        }
        updates={section:'personal',...changes(['email','alternate_mobile','gender','date_of_birth'])};
        if(form.full_name!==profile.full_name){
          const [first_name,...rest]=form.full_name.trim().split(/\s+/);
          Object.assign(updates,{first_name,last_name:rest.join(' ')});
        }
        break;
      }
      case 'job-preferences':
        Object.assign(updates,changes(['preferred_locations','relocation_preference','expected_monthly_salary']));
        break;
      case 'skills-languages':
        if(form.skill_option_ids){
          if(!selectedSkills.length)return setMessage('Select at least one skill for your preferred industry.');
          Object.assign(updates,{industry_option_id:industry.id,skill_option_ids:selectedSkills});
        }
        if(form.languages!==profile.languages){
          updates.language_option_ids=optionsFor(masters,'languages').filter(x=>form.languages.includes(x.name)).map(x=>x.id);
        }
        break;
      case 'work-experience': {
        const level=experienceChoices.find(option=>option.name===form.experience_type);
        if(!level)return setMessage('Select experience');
        updates.experience_level_option_id=level.id;
        if(level.name==='Experienced')Object.assign(updates,changes(['recent_company','work_started_month','experience_details']));
        break;
      }
      case 'education-training':
        updates=educationUpdate(form,qualificationChoices);
        if(!updates)return setMessage('Select qualification');
        break;
      case 'my-locations': {
        const district=districts.find(option=>option.name===address.district);
        if(!stateOption||!address.district.trim()||!address.currentLocation.trim())return setMessage('Choose your current location to continue.');
        if(!address.districtCustom&&!district)return setMessage('Select district');
        if(!address.sameAddress&&!address.permanentLocation.trim())return setMessage('Enter your permanent location.');
        Object.assign(updates,{
          state_id:stateOption.id,district_id:address.districtCustom?null:district.id,
          district:address.district,district_is_custom:address.districtCustom,current_location:address.currentLocation,
          permanent_location:address.sameAddress?address.currentLocation:address.permanentLocation,
          location_consent:address.locationConsent,
        });
        if(address.locationSource)Object.assign(updates,{location_source:address.locationSource,
          latitude:address.latitude,longitude:address.longitude,google_place_id:address.placeId});
        break;
      }
      case 'privacy-communication':
        Object.assign(updates,changes(['location_consent','call_consent','sms_consent','whatsapp_consent','email_consent','photo_consent']));
        break;
      default:return;
    }
    setSaving(true);setMessage('');
    try{
      const{data}=await axios.patch('/candidate-api/profile',updates);
      setProfile(data.candidate);finishEdit(data.candidate);toast(t('Profile changes saved'));
    }catch(error){const errors=error.response?.data?.errors||{};const detail=Object.values(errors).flat()[0];setMessage(detail||error.response?.data?.message||'Profile changes could not be saved. Please try again.')}finally{setSaving(false)}
  };
  const editing=id=>edit===id;
  const field=(label,key,type='text',wide=false)=>{
    const value=displayValue(key,form[key],intlLocale);
    const editable=(editing('personal-contact')&&['full_name','alternate_mobile','email'].includes(key))||
      (editing('job-preferences')&&key==='expected_monthly_salary');
    const display=key==='languages'&&form.languages?.length?form.languages.map(x=>t(x)).join(', '):
      value==='Not provided'||['gender','experience_type','relocation_preference','preferred_industry'].includes(key)?t(value):value;
    return <label className={wide?'wide':''} key={key}>{t(label)}{editable?
      <input type={type} name={key} autoComplete={key==='email'?'email':undefined} value={form[key]??''} onChange={e=>set(key,e.target.value)}/>
      :<b>{display}</b>}</label>;
  };
  if(loading)return <LoadingSkeleton label={t("Loading your profile…")}/>;
  if(!profile)return <div className="profile-error">{t(message||'Your profile is unavailable.')}</div>;
  const trainingLinked=profile.training_linked;
  const educationTitle=t(trainingLinked?'Education & training':'Education');
  const sectionElement=id=>document.getElementById(id)?.closest('section');
  function startEdit(id){
    if(id==='my-locations'){
      setAddress({state:profile.state||'',district:profile.district||'',districtCustom:profile.district_is_custom,
        currentLocation:profile.current_location||'',permanentLocation:profile.permanent_location||'',
        sameAddress:!profile.permanent_location||profile.current_location===profile.permanent_location,
        locationConsent:profile.location_consent});
      setAddressErrors({});
    }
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
          <WorkspaceAction icon={Save} disabled={Boolean(saving)} onClick={submit}>{saving===true?t('Saving…'):t('Save')}</WorkspaceAction>
          <WorkspaceAction variant="secondary" icon={X} disabled={Boolean(saving)} onClick={()=>finishEdit(profile)}>{t('Cancel')}</WorkspaceAction>
        </>:<>
          {id==='personal-contact'&&<ProfilePassword modal onSuccess={toast} initiallyOpen={location.hash==='#password'} onDismiss={()=>{if(location.hash==='#password')nav(location.pathname,{replace:true})}}/>}
          <WorkspaceAction className="profile-section-edit" variant="secondary" icon={Pencil} disabled={Boolean(edit||saving)} onClick={()=>startEdit(id)}>
            {t('Edit')}<span className="profile-sr-only"> {title}</span>
          </WorkspaceAction>
        </>}
      </div>
    </header>
    {editing(id)&&message&&<div className="profile-error" role="alert">{t(message)}</div>}
  </>;
  return <div className="candidate-profile-page">
    <PageHead title={t("My Profile")} sub={t('Keep your information accurate to improve job matches.')}/>
    <div className="profile-layout"><aside className="profile-identity-column">
      <ProfileIdentity profile={profile} strength={strength} onUpdate={updateIdentity} busy={saving} setBusy={setSaving}/>
    <div className="profile-sidebar">
      <section className="panel profile-navigation"><header><div><h3>{t("Your profile at a glance")}</h3><p>{t("Jump to the details you want to update.")}</p></div></header><nav aria-label={t("Profile sections")}>{[['personal-contact',t('Personal details')],['job-preferences',t('Job preferences')],['skills-languages',t('Skills & languages')],['work-experience',t('Work experience')],['education-training',educationTitle],['my-locations',t('My locations')],['privacy-communication',t('Privacy & communication')]].map(([id,label],index)=><a key={id} href={`#${id}`}><span>{String(index+1).padStart(2,'0')}</span>{label}<ArrowRight size={14}/></a>)}</nav></section>
      <section className="panel profile-activity"><header><div><h3>{t("My career activity")}</h3><p>{t("Take the next step in your job search.")}</p></div></header>{[['/candidate/opportunities','Job opportunities','Explore jobs that suit you',BriefcaseBusiness],['/candidate/interests','My job interests','Follow the jobs you are interested in',CheckCircle2],['/candidate/interviews','My interviews','View interview updates',Phone],['/candidate/consent','Job interest & consent','Review your placement preferences',ShieldCheck]].map(([path,title,description,Icon])=><button key={path} onClick={()=>nav(path)}><Icon/><span><b>{t(title)}</b><small>{t(description)}</small></span><ArrowRight/></button>)}</section>
    </div></aside>
    <div className="profile-workspace">
    <div className="profile-sections">
      <section className="panel" aria-labelledby="personal-contact">{sectionHead('personal-contact',t('Personal details'))}<div className="panel-body profile-field-grid">
        {field('Full name','full_name')}{field('WhatsApp mobile','whatsapp')}{field('Email address','email','email')}{field('Alternate mobile','alternate_mobile')}
        {editing('personal-contact')?<><DateField name="date_of_birth" label={t('Date of birth')} value={form.date_of_birth||''} onChange={value=>set('date_of_birth',value)} minDate={birthDates.min} maxDate={birthDates.max} initialDate={birthDates.initial} hint={t('Select your birth year, month and day.')}/>
          <GenderOptions optional value={form.gender} onChange={value=>set('gender',value)}/></>:<>{field('Gender','gender')}{field('Date of birth','date_of_birth')}</>}

      </div></section>
      <section className="panel" aria-labelledby="job-preferences">{sectionHead('job-preferences',t('Job preferences'),t('Where and how you want to work'),BriefcaseBusiness)}<div className="panel-body profile-field-grid">
        {editing('job-preferences')?<>
          <RegistrationSelect required={false} name="relocation" label={t('Willing to relocate for a job?')}
            value={form.relocation_preference||''} options={['No','Yes - within district','Yes - within state','Yes - anywhere in India']}
            onChange={value=>{
              const local=['No','Yes - within district'].includes(value);
              const locations=local&&form.district&&form.state?[`${form.district}, ${form.state}`]:
                value==='Yes - within state'&&form.state?form.preferred_locations.filter(item=>item.endsWith(', '+form.state)):form.preferred_locations;
              setForm(current=>({...current,relocation_preference:value,preferred_locations:locations}));
            }}/>
          {['No','Yes - within district'].includes(form.relocation_preference)&&form.district&&form.state?
            <div className="wide profile-tags"><span>{form.district}, {form.state}</span><small>{t('To choose other districts, change your relocation preference above.')}</small></div>
            :<PreferredLocations state={form.relocation_preference==='Yes - within state'?form.state:null} value={form.preferred_locations||[]} onChange={items=>set('preferred_locations',items)} disabled={Boolean(saving)}/>}
        </>:<>
          {field('Willing to relocate','relocation_preference')}
          <div className="wide preferred-places"><span>{t('Preferred job locations')}</span><div className="profile-tags">
            {form.preferred_locations?.length?form.preferred_locations.map((item,i)=><span key={i}>{item}</span>):t('Not provided')}
          </div></div>
        </>}
        {field('Expected monthly salary','expected_monthly_salary','number')}


      </div></section>
      <section className="panel" aria-labelledby="skills-languages">{sectionHead('skills-languages',t('Skills & languages'),t('Your strengths and the languages you know'),Languages)}<div className="panel-body profile-field-grid">
        {editing('skills-languages')?<>
          <div className="wide profile-industry-field"><RegistrationSelect name="preferred_industry" label={t("Preferred industry")} value={industry?.name||''} options={industryChoices.map(option=>option.name)} onChange={changeIndustry}/></div>
          <SkillsSelect options={skillChoices} value={selectedSkills} onChange={ids=>set('skill_option_ids',ids)} disabled={!industry} industry={industry?.name}/>
        </>:<>{field('Preferred industry','preferred_industry','text',true)}<div className="wide profile-tags">{skillNames(form.skills).map(skill=><span key={skill}>{skill}</span>)}{!form.skills&&<p>{t("No skills added yet.")}</p>}</div></>}
        {editing('skills-languages')?<fieldset className="wide reg-language-section">
          <legend>{t('Languages you know')}</legend><p>{t('Select the languages you can comfortably communicate in.')}</p>
          <div>{optionsFor(masters,'languages').map(({id,name})=>{
            const selected=form.languages.includes(name);
            return <label className={selected?'selected':''} key={id}><input type="checkbox" checked={selected}
              onChange={e=>set('languages',e.target.checked?[...form.languages,name]:form.languages.filter(x=>x!==name))}/><span>{t(name)}</span></label>;
          })}</div></fieldset>:field('Languages','languages','text',true)}

      </div></section>
      <section className="panel" aria-labelledby="work-experience">{sectionHead('work-experience',t('Work experience'),t('Your experience level and work background'),BriefcaseBusiness)}<div className="panel-body profile-field-grid">
        {editing('work-experience')?<>
          <WorkStatusCards value={form.experience_type} options={experienceChoices.map(item=>item.name)} onChange={value=>set('experience_type',value)}/>
          {form.experience_type==='Experienced'&&<RecentWorkDetails data={{recentCompany:form.recent_company||'',workStartedMonth:form.work_started_month||'',experienceDetails:form.experience_details||''}}
            onChange={(key,value)=>set({recentCompany:'recent_company',workStartedMonth:'work_started_month',experienceDetails:'experience_details'}[key],value)}/>}
        </>:<>{field('Experience level','experience_type')}
          {form.experience_type!=='Fresher'&&<>{field('Recent / last company','recent_company')}{field('Started working','work_started_month')}{field('Role / work details','experience_details','text',true)}</>}
        </>}

      </div></section>
      <section className="panel" aria-labelledby="education-training">{sectionHead('education-training',educationTitle,t(trainingLinked?'Your qualification and registered training information':'Your qualification and education details'),GraduationCap)}<div className="panel-body profile-field-grid">
        {editing('education-training') ? (
          <ProfileEducation form={form} options={qualificationChoices} onChange={next=>{setMessage('');setForm(current=>({...current,...next}));}}/>
        ) : <>
          <label>{t('Highest qualification')}<b>{t(form.qualification || 'Not provided')}</b></label>
          {educationFields(form.qualification).map(item=>{
            const value=form.education_details?.[item.key];
            const choices=item.key==='specialization'?specializationOptions(form.education_details?.course || ''):item.options;
            return <label key={item.key}>{t(item.label)}<b>{choices?.includes(value)?t(value):value||t('Not provided')}</b></label>;
          })}
        </>}
        {trainingLinked&&<>
          {(profile.training_partner||profile.training_center||profile.batch_code)&&<div className="wide profile-training-note"><GraduationCap size={18}/><span>{t("Training information is managed by your training center.")}</span></div>}
          {field('Training partner','training_partner')}{field('Training center','training_center')}{field('Actual batch code','batch_code')}{field('Training status','training_status')}{field('Batch end date','batch_end_date')}
        </>}
      </div></section>
      <section className="panel profile-resume-card"><header><div><h3>{t("Resume")}</h3><p>{t("Your saved profile details power your EXOWORK resume.")}</p></div><button className="btn ghost" onClick={()=>nav('/candidate/resume')}><GraduationCap size={16}/>{t("Manage resume")}</button></header></section>
      <section className="panel" aria-labelledby="my-locations">{sectionHead('my-locations',t('My locations'),t('Your current address and permanent location'),MapPin)}<div className="panel-body profile-field-grid">
        {editing('my-locations')?
          <LocationStep addressOnly data={address} setData={setAddress} errors={addressErrors} setErrors={setAddressErrors} masters={masters} districts={districts}/>
          :<>{field('State','state')}{field('District','district')}{field('Current location','current_location')}{field('Permanent location','permanent_location')}</>}

      </div></section>
      <section className="panel" aria-labelledby="privacy-communication">{sectionHead('privacy-communication',t('Privacy & communication'),t('Choose how we contact you and use your profile'),ShieldCheck)}<div className="panel-body profile-field-grid">
        {Object.entries({call_consent:'Phone calls',sms_consent:'SMS alerts',whatsapp_consent:'WhatsApp messages',email_consent:'Email updates',photo_consent:'Allow authorized hiring teams to view an uploaded photo',location_consent:'Use my location for nearby job recommendations'}).map(([key,label])=>
          <label key={key} className={editing('privacy-communication')?'profile-channel':''}>
            <span>{t(label)}</span>{editing('privacy-communication')?<input type="checkbox" checked={Boolean(form[key])} onChange={e=>set(key,e.target.checked)}/>:<b>{form[key]?t('Allowed'):t('Disabled')}</b>}
          </label>)}

      </div></section>
    </div>

    </div></div>
    <section className="profile-privacy-summary"><h3>{t('Profile & document privacy')}</h3>    <div className="profile-control-strip">
      <div><span className="control-icon"><Camera/></span><div><b>{t("Profile photograph")}</b><small>{t(profile.photo_added?'A photograph is securely stored':profile.photo_consent?'Photo sharing allowed · no image uploaded':'No photograph uploaded')}</small></div><Status tone={profile.photo_consent?'active':'pending'}>{t(profile.photo_consent?'Sharing enabled':'Sharing disabled')}</Status></div>
      <div><span className="control-icon"><LocateFixed/></span><div><b>{t('Location-assisted matching')}</b><small>{t(form.location_consent?'Enabled for nearby job suggestions':'Disabled · manual locations used')}</small></div></div>
      <div><span className="control-icon"><ShieldCheck/></span><div><b>{t('Aadhaar capture')}</b><small>{t(profile.aadhaar_added?'Encrypted Aadhaar is on file · value hidden':'Not added · optional')}</small></div><Status tone="pending"><EyeOff/> {t('Restricted')}</Status></div>
    </div>
</section>
  </div>;
}

