import {LanguageSelector, useTranslation} from '../../i18n/LocaleProvider.jsx';
import {personalSectionErrors, personalErrorSection} from '../../features/auth/personalStep.mjs';
import RecentWorkDetails from '../../components/RecentWorkDetails.jsx';
import WorkStatusCards from '../../components/WorkStatusCards.jsx';
import useDraftPhoto from '../../features/auth/useDraftPhoto.js';
import EducationDetails from '../../components/EducationDetails.jsx';
import {educationErrors} from '../../features/auth/education.mjs';
import RegistrationSkeleton from '../../components/RegistrationSkeleton.jsx';
import useRegistrationStepUrl from '../../features/auth/useRegistrationStepUrl.js';
import LocationStep from './LocationStep.jsx';
import useRegistrationFiles from '../../features/auth/useRegistrationFiles.js';
import useCandidateProgress from '../../features/auth/useCandidateProgress.js';
import useRegistrationStep from '../../features/auth/useRegistrationStep.js';
import GenderOptions from '../../components/GenderOptions.jsx';
import DocumentUpload from '../../components/DocumentUpload.jsx';
import SkillsSelect from '../../components/SkillsSelect.jsx';
import {skillsForIndustry} from '../../features/auth/candidate-skills.mjs';
import useRegistrationDraft from '../../features/auth/useRegistrationDraft.js';
import DateField from '../../components/DateField.jsx';
import ProfilePhotoUpload from '../../components/ProfilePhotoUpload.jsx';
import {birthDateRange} from '../../components/date-utils.mjs';
import {publicAuthError, publicAuthFields} from '../../features/auth/publicAuthError.js';
import {candidateJobDestination, carryCandidateJobDestination} from '../../features/auth/candidateJobDestination.mjs';
import {useValidationFocus} from '../../features/auth/useValidationFocus.js';
import RegistrationSelect from '../../components/RegistrationSelect.jsx';
import React,{useEffect,useState}from'react';

import axios from'axios';

import{Link,useNavigate,useLocation}from'react-router-dom';

import{ArrowLeft,ArrowRight,BriefcaseBusiness,CheckCircle2,GraduationCap,MapPin,LogOut,ShieldCheck,UserRound}from'lucide-react';

import BrandLogo from'../../components/BrandLogo.jsx';

import{useToast}from'../../App';



const steps=[['Account',UserRound],['Personal',UserRound],['Location',MapPin],['Employability',BriefcaseBusiness],['Documents',GraduationCap],['Consent & review',ShieldCheck]];

const empty={personalSection:'personal',fullName:'',firstName:'',lastName:'',whatsapp:'',alternate:'',email:'',password:'',passwordConfirmation:'',gender:'',dateOfBirth:'',qualification:'',education:{},latitude:'',longitude:'',placeId:'',locationSource:'manual',sameAddress:true,state:'',district:'',currentLocation:'',permanentLocation:'',preferredLocations:'',relocation:'No',skills:'',skillOptionIds:[],experienceType:'Fresher',experienceDetails:'',recentCompany:'',workStartedMonth:'',salary:'',availability:'Yes',industry:'',languages:['Hindi'],trainingStatus:'Not enrolled',trainingPartner:'',trainingCenter:'',batchCode:'',batchEndDate:'',aadhaar:'',locationConsent:true,photoConsent:true,callConsent:true,smsConsent:true,whatsappConsent:true,emailConsent:true,terms:true,privacy:true};

const signupRequired=[[],["whatsapp"],[],[],[],["terms","privacy"]];
const required=[[],['whatsapp','fullName','gender','dateOfBirth','qualification'],['state','district','currentLocation','preferredLocations','relocation'],['skillOptionIds','experienceType','industry','languages'],[],['terms','privacy']];

const labels={fullName:'Full name',experienceType:"Experience level",trainingStatus:"Training status",relocation:"Relocation preference",whatsapp:'WhatsApp mobile',password:'Password',passwordConfirmation:'Password confirmation',firstName:'First name',lastName:'Last name',gender:'Gender',dateOfBirth:'Date of birth',qualification:'Qualification',state:'State',district:'District',currentLocation:'Current location',permanentLocation:'Permanent location',preferredLocations:'Preferred job location',skills:'Candidate skills',skillOptionIds:'Candidate skills',salary:'Expected salary',availability:'Availability',industry:'Preferred industry',languages:'Languages',terms:'Terms acceptance',privacy:'Privacy acceptance'};

const serverKeys={recent_company:'recentCompany',work_started_month:'workStartedMonth',skill_option_ids:'skillOptionIds',date_of_birth:'dateOfBirth',full_name:'fullName',first_name:'fullName',last_name:'fullName',alternate_mobile:'alternate',password_confirmation:'passwordConfirmation',current_location:'currentLocation',permanent_location:'permanentLocation',preferred_locations:'preferredLocations',relocation_preference:'relocation',experience_type:'experienceType',experience_details:'experienceDetails',expected_monthly_salary:'salary',preferred_industry:'industry',training_status:'trainingStatus',training_partner:'trainingPartner',training_center:'trainingCenter',batch_code:'batchCode',batch_end_date:'batchEndDate',aadhaar_number:'aadhaar',terms_accepted:'terms',privacy_accepted:'privacy',qualification_option_id:'qualification',state_id:'state',district_id:'district',experience_level_option_id:'experienceType',industry_option_id:'industry',language_option_ids:'languages'};

const stepFor={recentCompany:3,workStartedMonth:3,latitude:2,longitude:2,google_place_id:2,location_source:2,fullName:1,whatsapp:1,email:1,password:1,passwordConfirmation:1,firstName:1,lastName:1,alternate:1,photo:1,gender:1,dateOfBirth:1,qualification:1,state:2,district:2,currentLocation:2,permanentLocation:2,preferredLocations:2,relocation:2,skills:3,skillOptionIds:3,experienceType:3,experienceDetails:3,salary:3,availability:3,industry:3,languages:3,trainingStatus:4,trainingPartner:4,trainingCenter:4,batchCode:4,batchEndDate:4,aadhaar:4,resume:4,certificate:4,terms:5,privacy:5};

const draftTokenKey='exo-candidate-draft-token';

const localDraftKey='exo-candidate-registration-safe-v1';

const safeLocalFields=['experienceType','relocation','availability','industry','languages','trainingStatus'];







export default function CandidateRegistration({mode='public',verifiedPhone='',verificationToken=''}){const {t} = useTranslation();

  const nav=useNavigate(),toast=useToast(),route=useLocation();
  const jobDestination=mode==='public'?candidateJobDestination(route.search):null;
  const personalSection=new URLSearchParams(route.search).get('section')==='education'?'education':'personal';
  const goPersonalSection=section=>{setData(d=>({...d,personalSection:section}));const params=new URLSearchParams(route.search);params.set('step','1');params.set('section',section);nav(`${route.pathname}?${params}`);};
  const birthDates=birthDateRange();

  const inviteToken=new URLSearchParams(window.location.search).get('invite')||'';

  const optional=mode==='public';
  const [invite,setInvite]=useState(null),[inviteError,setInviteError]=useState('');

  useEffect(()=>{if(inviteToken)axios.get('/api/candidate-invite',{params:{token:inviteToken}}).then(()=>setInvite(true)).catch(e=>setInviteError(publicAuthError(e,'Invalid invitation.')))},[]);

  const preview=new URLSearchParams(window.location.search).get('test')==='1';

  const {data,setData,step,setStep:setStoredStep,clear:clearProgress,restored:restoredProgress}=useRegistrationDraft('candidate',verifiedPhone,{...empty,...(optional?{experienceType:'',languages:[],relocation:''}:{}),whatsapp:verifiedPhone},1,inviteToken);
  const[masters,setMasters]=useState(null),[districts,setDistricts]=useState([]),[files,setFiles]=useState({}),[errors,setErrors]=useState({}),[busy,setBusy]=useState(false),[loggingOut,setLoggingOut]=useState(false),[result,setResult]=useState(null),[message,setMessage]=useState('');

  useEffect(()=>{
    if(!result||!jobDestination)return;
    const timer=setTimeout(()=>nav(jobDestination,{replace:true}),5000);
    return()=>clearTimeout(timer);
  },[result,jobDestination,nav]);

  const fileProgress=useRegistrationFiles(`candidate:${verifiedPhone}:${inviteToken}`,files,setFiles,mode==='public'&&!preview&&!result);
  const progress=useCandidateProgress({phone:verifiedPhone,scope:inviteToken,data,step,setData,setStep:setStoredStep,restored:restoredProgress,enabled:mode==='public'&&!preview&&!result});

  useEffect(()=>{if(step===1)setData(d=>d.personalSection===personalSection?d:{...d,personalSection})},[step,personalSection]);
  const draftPhoto=useDraftPhoto({enabled:Boolean(verifiedPhone)&&!preview&&!result,scope:inviteToken,initialUrl:progress.photoUrl,onError:error=>setErrors(current=>({...current,photo:error}))});

  useEffect(()=>{if(preview||restoredProgress||verifiedPhone)return;try{localStorage.removeItem('exo-candidate-registration');const saved=JSON.parse(localStorage.getItem(localDraftKey)||'{}');setData(current=>({...current,...Object.fromEntries(safeLocalFields.filter(key=>Object.hasOwn(saved,key)).map(key=>[key,saved[key]])),...(verifiedPhone?{whatsapp:verifiedPhone}:{})}));setStep(Math.max(1,Math.min(5,Number(saved.lastStep)||1)))}catch{}let token='';try{token=sessionStorage.getItem(draftTokenKey)||'';const legacy=localStorage.getItem(draftTokenKey);if(!token&&legacy){token=legacy;sessionStorage.setItem(draftTokenKey,legacy)}localStorage.removeItem(draftTokenKey)}catch{}if(!token)return;axios.get(`/api/candidate-drafts/${encodeURIComponent(token)}`).then(({data:response})=>{setData(current=>({...current,...response.draft.data,whatsapp:verifiedPhone||response.draft.data.whatsapp,password:'',passwordConfirmation:'',aadhaar:'',terms:true,privacy:true}));setStep(Math.max(1,Math.min(5,Number(response.draft.last_step)||1)));toast('Draft restored. Continue your profile setup.')}).catch(()=>{try{sessionStorage.removeItem(draftTokenKey)}catch{}})},[]);

  useEffect(()=>{axios.get('/api/master-data').then(({data})=>setMasters(data)).catch(()=>setMessage('Form choices could not be loaded. Refresh the page.'))},[]);

  useEffect(()=>{const state=masters?.states.find(x=>x.name===data.state);if(!state){setDistricts([]);return}axios.get(`/api/master-data/states/${state.slug}/districts`).then(({data})=>setDistricts(data.districts)).catch(()=>setDistricts([]))},[masters,data.state]);



  const fullName=data.fullName || [data.firstName,data.lastName].filter(Boolean).join(' ');
  const validationRef=useValidationFocus(errors,message);
  useRegistrationStep(step===1?`1:${personalSection}`:step,validationRef);
  const set=(key,value)=>{if(key==='whatsapp'&&verifiedPhone)return;setData(d=>({...d,[key]:value,...(key==='fullName'?{firstName:'',lastName:''}:{})}));setErrors(e=>({...e,[key]:undefined}));setMessage('')};

  const stepErrors=(step)=>{const next={};(optional?signupRequired:required)[step].forEach(key=>{if(key==='preferredLocations'&&['No','Yes - within district'].includes(data.relocation))return;if(key==='fullName'){if(!fullName.trim())next.fullName=['Full name is required.'];return;}if(!data[key]||(typeof data[key]==='string'&&!data[key].trim())||(Array.isArray(data[key])&&!data[key].length))next[key]=[`${labels[key]} is required.`]});if(step===1&&errors.photo)next.photo=errors.photo;if(!optional&&step===1)Object.assign(next,educationErrors(data.qualification,data.education));if(!optional&&step===3&&data.experienceType!=='Fresher'&&!String(data.salary).trim())next.salary=['Expected salary is required.'];if(!optional&&step===2&&data.sameAddress===false&&!data.permanentLocation.trim())next.permanentLocation=['Enter your permanent location.'];if(step===1&&data.whatsapp&&!/^\d{10}$/.test(data.whatsapp.replace(/\D/g,'')))next.whatsapp=['Enter a valid 10-digit mobile number.'];return next};

  const firstIncomplete=[1,2,3,4].find(index=>Object.keys(stepErrors(index)).length>0)||5;
  const setStep=useRegistrationStepUrl({step,setStoredStep,ready:progress.ready&&fileProgress.ready,maxStep:firstIncomplete});

  const advance=async()=>{
    if(step===1&&personalSection==='personal'){
      const next=personalSectionErrors(stepErrors(1),'personal');setErrors(next);
      if(!Object.keys(next).length){setBusy(true);try{await progress.save({data:{...data,personalSection:'education'},step:1});goPersonalSection('education');}finally{setBusy(false)}}
      return;
    }
    const next=stepErrors(step);if(step===1&&Object.keys(next).length)goPersonalSection(personalErrorSection(next));if(step===4){for(const key of ['resume','certificate'])if(errors[key])next[key]=errors[key];if(data.aadhaar&&!/^\d{12}$/.test(data.aadhaar.replace(/\s/g,'')))next.aadhaar=['Enter a valid 12-digit Aadhaar number or leave it empty.'];}setErrors(next);
    if(!Object.keys(next).length){setBusy(true);try{await progress.save({data,step:step+1});setStep(step+1)}finally{setBusy(false)}}
  };

  const logout=async()=>{
    if(loggingOut)return;
    setLoggingOut(true);setMessage('');
    try{
      await draftPhoto.flush();
      await fileProgress.flush();
      await progress.save({data:{...data,personalSection},step},{strict:true});
      await progress.finish();
      const response=await axios.post('/auth/logout',{}, {headers:{'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content}});
      const meta=document.querySelector('meta[name="csrf-token"]');if(meta&&response.data.csrf_token)meta.content=response.data.csrf_token;
      nav(carryCandidateJobDestination('/login?role=candidate',route.search),{replace:true});
    }catch(error){progress.resume();setMessage(publicAuthError(error,'Your latest progress could not be saved. Stay on this page and try logging out again.'));setLoggingOut(false);}
  };


  const submit=async()=>{if(mode!=='public'){setMessage('This registration mode is not connected to the public candidate account endpoint.');return}for(let index=0;index<steps.length;index++){
    const next=stepErrors(index);
    if(Object.keys(next).length){setErrors(next);if(index===1)goPersonalSection(personalErrorSection(next));else setStep(index);return}
  }
  setErrors({});setBusy(true);setMessage('');const form=new FormData();const stateOption=masters?.states.find(x=>x.name===data.state),districtOption=districts.find(x=>x.name===data.district);const masterOption=(type,name)=>masters?.[type].find(x=>x.name===name)?.id||'';const payload={qualification_option_id:masterOption('qualifications',data.qualification),state_id:stateOption?.id||'',district_id:data.districtCustom?'':districtOption?.id||'',district_is_custom:Number(Boolean(data.districtCustom)),experience_level_option_id:masterOption('experience_levels',data.experienceType),industry_option_id:masterOption('industries',data.industry),language_option_ids:masters?.languages.filter(x=>data.languages.includes(x.name)).map(x=>x.id)||[],full_name:fullName,whatsapp:verifiedPhone||data.whatsapp,verification_token:verificationToken,alternate_mobile:data.alternate,email:data.email,gender:data.gender,date_of_birth:data.dateOfBirth,qualification:data.qualification,state:data.state,district:data.district,current_location:data.currentLocation,permanent_location:data.sameAddress!==false?data.currentLocation:data.permanentLocation,latitude:data.latitude,longitude:data.longitude,google_place_id:data.placeId,location_source:data.locationSource,preferred_locations:['No','Yes - within district'].includes(data.relocation)?[[data.district,data.state].filter(Boolean).join(', ')].filter(Boolean):data.preferredLocations.split(';').map(x=>x.trim()).filter(Boolean),relocation_preference:data.relocation,skills:(masters?.candidate_skills||[]).filter(x=>data.skillOptionIds.includes(x.id)).map(x=>x.name).join(', '),skill_option_ids:data.skillOptionIds,experience_type:data.experienceType,experience_details:data.experienceType==='Experienced'?data.experienceDetails:'',recent_company:data.experienceType==='Experienced'?data.recentCompany:'',work_started_month:data.experienceType==='Experienced'?data.workStartedMonth:'',expected_monthly_salary:data.experienceType==='Fresher'?'':String(data.salary).replace(/\D/g,''),availability:'Yes',preferred_industry:data.industry,languages:data.languages,aadhaar_number:data.aadhaar,location_consent:1,photo_consent:Number(data.photoConsent),call_consent:Number(data.callConsent),sms_consent:Number(data.smsConsent),whatsapp_consent:Number(data.whatsappConsent),email_consent:Number(data.emailConsent),terms_accepted:Number(data.terms),privacy_accepted:Number(data.privacy),registration_source:mode,invite_token:inviteToken,draft_token:(()=>{try{return sessionStorage.getItem(draftTokenKey)||''}catch{return ''}})()};Object.entries(payload).forEach(([key,value])=>Array.isArray(value)?value.forEach(v=>form.append(`${key}[]`,v)):form.append(key,value??''));Object.entries(data.education||{}).forEach(([key,value])=>form.append(`education_details[${key}]`,value||''));Object.entries(files).forEach(([key,value])=>value&&form.append(key,value));try{const response=await axios.post('/api/candidates',form);try{sessionStorage.removeItem(draftTokenKey)}catch{}try{localStorage.removeItem(draftTokenKey);localStorage.removeItem(localDraftKey);localStorage.removeItem('exo-candidate-registration')}catch{}await progress.finish();await fileProgress.clear();clearProgress();if(jobDestination)setResult(response.data.candidate);else nav('/candidate/dashboard',{replace:true})}catch(error){const raw=publicAuthFields(error),mapped={};Object.entries(raw).forEach(([key,value])=>mapped[key.startsWith('education_details.')?key.replace('education_details.','education.'):serverKeys[key]||key]=value);setErrors(mapped);setMessage(publicAuthError(error,'Registration could not be completed. Please try again.'));const invalidStep=Object.keys(mapped).map(key=>key.startsWith('education.')?1:stepFor[key]).filter(Number.isInteger).sort((a,b)=>a-b)[0];if(invalidStep===1)goPersonalSection(personalErrorSection(mapped));else if(invalidStep!==undefined)setStep(invalidStep)}finally{setBusy(false)}};

  const successCandidate=result||(preview?{first_name:'Shubham',candidate_code:'EXO-CAN-PREVIEW'}:null);

  if(!progress.ready||!fileProgress.ready)return <RegistrationSkeleton error={progress.status==='restore-error'} onRetry={progress.retry}/>;
  if(successCandidate)return <main className="reg-success"><section className="success-card">

    <img className="success-confetti-overlay" src="/success-confetti.svg" alt="" aria-hidden="true"/>

    <div className="success-check-wrap"><span className="success-check-halo"/><span className="success-check-icon"><CheckCircle2/></span><i className="success-spark success-spark-one"/><i className="success-spark success-spark-two"/><i className="success-spark success-spark-three"/></div>

    <span className="success-label">{t("REGISTRATION COMPLETE")}</span>

    <h1>{successCandidate.first_name?<>{t("Welcome to EXOWORK,")}<br/>{successCandidate.first_name}.</>:t("Welcome to EXOWORK!")}</h1>

    <p className="success-message">{jobDestination?t("You’re registered! We’ll take you back to your job application."):t("Your profile is ready. Explore roles that match your skills and preferences, and take a look at what comes next.")}</p>

    <div className="success-id"><span>{t("YOUR EXO ID")}</span><strong>{successCandidate.candidate_code}</strong></div>

    <button className="success-cta" onClick={()=>jobDestination?nav(jobDestination,{replace:true}):nav(mode==='public'?'/candidate/dashboard':'/admin/candidates')}>{jobDestination?t("Continue to job application"):mode==='public'?t("Explore my dashboard"):t("Continue to candidate list")}<ArrowRight/></button>

    <p className="success-secure"><ShieldCheck/>{t("Your information is stored securely.")}</p>

  </section></main>;

  return <div className={'candidate-register '+(mode==='public'?'public-reg auth-registration':'embedded-reg')}>

    <header className="reg-top reg-top-autosave"><div className="reg-brand"><BrandLogo/></div><div className="reg-session-actions">{mode==='public'&&<LanguageSelector/>}<small role="status">{loggingOut?t("Saving your progress…"):progress.status==='saving'?t("Saving…"):progress.status==='offline'?t("Waiting to save"):progress.savedAt?t("Progress saved"):t("Your progress saves automatically")}</small>{mode==='public'?<button type="button" className="btn ghost" disabled={loggingOut||busy||draftPhoto.saving} onClick={logout}><LogOut size={16}/>{loggingOut?t("Logging out…"):t("Log out")}</button>:<Link className="btn ghost" to="/admin/candidates"><ArrowLeft size={16}/>{t("Exit")}</Link>}</div></header>

    <main><aside className="reg-aside"><span className="reg-kicker">{mode==='public'?t("CANDIDATE REGISTRATION"):t("ADMIN ENTRY")}</span><h1>{t("Create your work profile.")}</h1><p>{t("Add your details to find suitable opportunities.")}</p><div className="reg-progress"><div><b>{Math.round(step/(steps.length-1)*100)}%</b><span>{t("Profile setup")}</span></div><i><em style={{width:`${Math.round(step/(steps.length-1)*100)}%`}}/></i></div><nav>{steps.slice(1).map(([name,Icon],offset)=>{const index=offset+1;return <button type="button" key={name} className={index<step?'done':index===step?'active':''} onClick={()=>index<step&&setStep(index)}><span>{index<step?<CheckCircle2/>:<Icon/>}</span><div><b>{t(name)}</b><small>{index<step?t("Completed"):index===step?t("In progress"):t("Next step")}</small></div></button>})}</nav>{invite&&<p>{t('Your invitation automatically enrols you in your training batch.')}</p>}<div className="privacy-note"><ShieldCheck/><p>{t("Your profile is shared only through authorized hiring workflows.")}</p></div></aside>

      <section className={`reg-form${step===4?' reg-document-form':''}`} ref={validationRef}><div className="reg-form-head"><span>{t('Step {current} of {total}', {current: step, total: steps.length - 1})}</span><h2 tabIndex={-1}>{step===1?(personalSection==='personal'?t("Let’s get to know you"):t("Tell us about your education")):step===2?t("Your location"):t(steps[step][0])}</h2><p>{optional&&step<4?t("You can leave these details blank and add them later from your profile."):step===1?(personalSection==='personal'?t("A few basic details to start your work profile."):t("Choose your qualification and add the details for your resume.")):t(['Create secure access using your WhatsApp-active mobile.','Tell us a little about yourself to get started.','Tell us where you live and want to work.','Describe skills, experience and work preferences.','All documents are optional. You can skip this step and add them later.','Choose communication channels and review.'][step])}</p>{step===1&&<nav className="reg-personal-tabs" aria-label={t("Your details")}><button type="button" disabled={busy} aria-current={personalSection==='personal'?'step':undefined} onClick={()=>goPersonalSection('personal')}><span>1</span>{t("About you")}</button><button type="button" disabled={busy||draftPhoto.saving} aria-current={personalSection==='education'?'step':undefined} onClick={()=>personalSection==='personal'&&advance()}><span>2</span>{t("Your education")}</button></nav>}</div>

        {step===1&&personalSection==='personal'&&<div className="reg-fields reg-personal-fields"><ProfilePhotoUpload file={files.photo} savedUrl={draftPhoto.url} name={fullName} saving={draftPhoto.saving} onChange={photo=>{setFiles(current=>({...current,photo}));draftPhoto.change(photo,fullName)}} error={errors.photo} onError={error=>setErrors(current=>({...current,photo:error}))}/>{!verifiedPhone&&<Field name="whatsapp" label={t("WhatsApp-active mobile")} value={data.whatsapp} set={set} error={errors.whatsapp} wide/>}<div className="reg-personal-basic-row wide"><Field name="fullName" optional={optional} label={t("Full name")} value={fullName} set={set} error={errors.fullName}/><DateField name="dateOfBirth" label={t("Date of birth")} value={data.dateOfBirth} onChange={value=>set("dateOfBirth",value)} minDate={birthDates.min} maxDate={birthDates.max} initialDate={birthDates.initial} error={errors.dateOfBirth} hint={t("Select your birth year, month and day.")} required={!optional}/></div><GenderOptions optional={optional} value={data.gender} onChange={value=>set('gender',value)} error={errors.gender}/><details className="reg-extra-contact wide" open={Boolean(data.alternate||data.email||errors.alternate||errors.email)}><summary>{t("More ways to reach you ")}<span>{t("Optional")}</span></summary><p>{t("Add another number or email for job updates.")}</p><div><Field name="alternate" label={t("Calling / alternate mobile")} value={data.alternate} set={set} error={errors.alternate} optional/><Field name="email" label={t("Email address")} type="email" value={data.email} set={set} error={errors.email} optional/></div></details></div>}
        {step===1&&personalSection==='education'&&<div className="reg-fields reg-education-fields"><EducationDetails optional={optional} qualification={data.qualification} education={data.education} options={masters?.qualifications.map(x=>x.name)||[]} errors={errors} onChange={(qualification,education)=>{setData(current=>({...current,qualification,education}));setErrors(current=>Object.fromEntries(Object.entries(current).filter(([key])=>key!=='qualification'&&!key.startsWith('education.'))))}}/></div>}

        {step===2&&<LocationStep optional={optional} data={data} setData={setData} errors={errors} setErrors={setErrors} masters={masters} districts={districts}/>}

        {step===3&&<div className="reg-fields reg-work-fields">
          <section className="reg-work-section wide">
            
            <div className="reg-work-grid"><WorkStatusCards optional={optional} value={data.experienceType} onChange={value=>set('experienceType',value)} options={masters?.experience_levels.map(x=>x.name)||['Experienced','Fresher']} error={errors.experienceType}/>{data.experienceType==='Experienced'&&<RecentWorkDetails data={data} onChange={set} errors={errors}/>}{data.experienceType&&data.experienceType!=='Fresher'&&<div className="reg-salary-section"><Field name="salary" optional={optional} label={t("Expected monthly salary (INR)")} type="number" value={data.salary} set={set} error={errors.salary}/></div>}</div>
          </section>
          <section className="reg-work-section wide">
            <div className="reg-section-heading"><span>02</span><div><h3>{t("Your industry & skills")}</h3><p>{t("Choose where you want to work, then add the skills you know.")}</p></div></div>
            <Select optional={optional} name="industry" label={t("Preferred industry")} value={data.industry} set={(key,value)=>{setData(current=>({...current,industry:value,skillOptionIds:[]}));setErrors(current=>({...current,industry:undefined,skillOptionIds:undefined}))}} error={errors.industry} options={['',...(masters?.industries.map(x=>x.name)||[])]}/>
            <SkillsSelect optional={optional} options={skillsForIndustry(masters,data.industry)} value={data.skillOptionIds} onChange={value=>set('skillOptionIds',value)} error={errors.skillOptionIds||errors.skills} loading={!masters} disabled={!data.industry} industry={data.industry}/>
          </section>
          <fieldset className="reg-language-section wide" data-invalid={!!errors.languages}><legend>{t("Languages you know ")}{!optional&&<em>*</em>}</legend><p>{t("Select the languages you can comfortably communicate in.")}</p><div>{(masters?.languages.map(x=>x.name)||[]).map(language=><label key={language} className={data.languages.includes(language)?'selected':''}><input type="checkbox" checked={data.languages.includes(language)} onChange={e=>set('languages',e.target.checked?[...data.languages,language]:data.languages.filter(x=>x!==language))}/><span>{t(language)}</span></label>)}</div>{errors.languages&&<small className="reg-error">{errors.languages[0]}</small>}</fieldset>
        </div>}

        {step===4&&<div className="reg-fields reg-document-fields">
          <section className="reg-document-section wide" aria-labelledby="reg-uploads-title"><div className="reg-section-heading"><span><GraduationCap size={16}/></span><div><h3 id="reg-uploads-title">{t("Supporting documents")}</h3><p>{t("Add a resume or certificate to support your profile.")}</p></div></div><div className="reg-document-grid">{[['resume','Resume','Upload resume','.pdf,.doc,.docx','PDF, DOC or DOCX | Up to 5 MB'],['certificate','Qualification / training certificate','Upload certificate','.pdf,.jpg,.jpeg,.png','PDF, JPG or PNG | Up to 5 MB']].map(([name,label,action,accept,hint])=><DocumentUpload key={name} name={name} label={t(label)} action={t(action)} accept={accept} hint={t(hint)} file={files[name]} error={errors[name]} onChange={file=>{setFiles(current=>({...current,[name]:file}));setErrors(current=>({...current,[name]:undefined}))}} onError={error=>setErrors(current=>({...current,[name]:error?[error]:undefined}))}/>)}</div></section>
          <section className="reg-document-identity wide" aria-label={t("Optional identity details")}><Field name="aadhaar" label={t("Aadhaar number (optional)")} value={data.aadhaar} set={set} error={errors.aadhaar} optional hint={t("Optional. Your Aadhaar number is stored securely.")}/></section>
          <div className="reg-document-notice wide"><ShieldCheck aria-hidden="true"/><p><strong>{t("Before you save a draft")}</strong>{verifiedPhone?t("Your details save automatically. Uploaded files are kept on this browser until you complete registration."):t("Aadhaar and uploaded files are not saved in drafts. Add them again if you return later.")}</p></div>
        </div>}


        {step===5&&<div className="consent-review"><div className="review-summary"><h3>{t("Candidate profile summary")}</h3><div><span>{t("Name")}<b>{fullName||"—"}</b></span><span>WhatsApp<b>{data.whatsapp}</b></span><span>{t("Location")}<b>{[data.currentLocation,data.district].filter(Boolean).join(', ')||'—'}</b></span><span>{t("Job preference")}<b>{data.industry||"—"}{data.experienceType!=='Fresher'&&data.salary?` · ₹${data.salary}`:''}</b></span></div></div><h3>{t("Communication preferences")}</h3><div className="consent-channels">{[['callConsent','Phone calls'],['smsConsent','SMS alerts'],['whatsappConsent','WhatsApp messages'],['emailConsent','Email updates']].map(([key,label])=><label key={key}><span><ShieldCheck/></span><div><b>{t(label)}</b><small>{t("Jobs and interview updates")}</small></div><input type="checkbox" checked={data[key]} onChange={e=>set(key,e.target.checked)}/></label>)}</div><Legal checked={data.terms} onChange={v=>set('terms',v)} error={errors.terms}>{t("I agree to the Terms & Conditions and candidate-job matching processing.")}</Legal><Legal checked={data.privacy} onChange={v=>set('privacy',v)} error={errors.privacy}>{t("I accept the Privacy Policy and understand my data rights.")}</Legal><div className="consent-proof"><ShieldCheck/><p>{t("Consent evidence stores notice version 1.0, timestamp, registration source and selected channels.")}</p></div></div>}

        {inviteError&&<div role="alert">{t(inviteError)}</div>}{message&&<div className="reg-submit-error" role="alert">{t(message)}</div>}

        {fileProgress.error&&<p role="status" style={{padding:"0 16px",fontSize:12}}>{t(fileProgress.error)}</p>}<footer className="reg-footer">{step>1||personalSection==='education'?<button type="button" className="btn ghost" disabled={loggingOut} onClick={()=>step===1?goPersonalSection('personal'):setStep(x=>x-1)}><ArrowLeft/>{t("Previous")}</button>:<span/>}<div><button type="button" className="btn primary" disabled={busy||loggingOut||draftPhoto.saving||!masters||!!inviteError||(!!inviteToken&&!invite)} onClick={step<5?advance:submit}>{busy?(step===5?t("Creating profile…"):t("Saving progress…")):step===5?t("Create candidate profile"):step===1?(personalSection==='personal'?t("Continue to education"):t("Continue to location")):step===4&&!data.aadhaar&&!files.resume&&!files.certificate?t("Skip for now"):t("Continue")}{!busy&&<ArrowRight/>}</button></div></footer>

      </section></main>

  </div>;

}



const fieldPlaceholders={recentCompany:'Enter your recent or last company',fullName:'Enter your full name',whatsapp:'10-digit WhatsApp-active mobile',email:'name@example.com',password:'Minimum 8 characters',passwordConfirmation:'Re-enter your password',firstName:'Enter first name',lastName:'Enter last name',alternate:'10-digit alternate mobile, if available',age:'Age in completed years',currentLocation:'Enter city, town or block',permanentLocation:'Enter permanent location',preferredLocations:'For example, Jaipur; Delhi',skills:'For example, machine operation and quality checks',experienceDetails:'Describe your previous work',salary:'Expected amount per month',trainingPartner:'Enter training partner name',trainingCenter:'Enter training center name',batchCode:'Enter batch code',aadhaar:'12-digit number, if you choose to provide it'};

function Field({name,label,value,set,error,type='text',optional=false,wide=false,hint,textarea=false,disabled=false}){const {t} = useTranslation();return <label className={`form-label reg-field ${wide?'wide ':''}${error?'has-error':''}`}><span>{label}{!optional&&<em>*</em>}</span>{textarea?<textarea rows="3" value={value} placeholder={t(fieldPlaceholders[name])} onChange={e=>set(name,e.target.value)}/>:<input disabled={disabled} type={type} value={value} placeholder={type==='date'?undefined:t(fieldPlaceholders[name])} onChange={e=>set(name,e.target.value)}/>} {hint&&<small>{hint}</small>}{error&&<small className="reg-error">{t(error[0])}</small>}</label>}

function Select({optional,name,label,value,set,error,options,disabled=false}){return <RegistrationSelect required={!optional} name={name} label={label} value={value} onChange={value=>set(name,value)} error={error} options={options} disabled={disabled} allowOther={name==='state'}/>}

function Toggle({label,checked,onChange}){const {t} = useTranslation();return <div className="location-permission wide"><ShieldCheck/><div><b>{label}</b><p>{t("You can change this preference later.")}</p></div><label className="switch"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><i/></label></div>}

function Legal({checked,onChange,error,children}){const {t} = useTranslation();return <><label className="legal-check" data-invalid={!!error}><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span>{children}</span></label>{error&&<small className="reg-error">{t(error[0])}</small>}</>}
