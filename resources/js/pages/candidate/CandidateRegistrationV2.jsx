import {publicAuthError, publicAuthFields} from '../../features/auth/publicAuthError.js';
import {useValidationFocus} from '../../features/auth/useValidationFocus.js';
import SelectOther from '../../components/SelectOther.jsx';
import {VerifiedNumber} from '../../features/auth/components/PhoneVerification.jsx';
import React,{useEffect,useState}from'react';

import axios from'axios';

import{Link,useNavigate}from'react-router-dom';

import{ArrowLeft,ArrowRight,BriefcaseBusiness,CheckCircle2,GraduationCap,MapPin,Save,ShieldCheck,Upload,UserRound}from'lucide-react';

import BrandLogo from'../../components/BrandLogo.jsx';

import{useToast}from'../../App';



const steps=[['Account',UserRound],['Personal',UserRound],['Location',MapPin],['Employability',BriefcaseBusiness],['Training & files',GraduationCap],['Consent & review',ShieldCheck]];

const empty={firstName:'',lastName:'',whatsapp:'',alternate:'',email:'',password:'',passwordConfirmation:'',gender:'',age:'',qualification:'',state:'Rajasthan',district:'',currentLocation:'',permanentLocation:'',preferredLocations:'',relocation:'No',skills:'',experienceType:'Fresher',experienceDetails:'',salary:'',availability:'Yes',industry:'',languages:['Hindi'],trainingStatus:'Not enrolled',trainingPartner:'',trainingCenter:'',batchCode:'',batchEndDate:'',aadhaar:'',locationConsent:false,photoConsent:true,callConsent:true,smsConsent:true,whatsappConsent:true,emailConsent:true,terms:false,privacy:false};

const required=[['whatsapp','password','passwordConfirmation'],['firstName','lastName','gender','age','qualification'],['state','district','currentLocation','permanentLocation','preferredLocations','relocation'],['skills','experienceType','salary','availability','industry','languages'],['trainingStatus'],['terms','privacy']];

const labels={experienceType:"Experience level",trainingStatus:"Training status",relocation:"Relocation preference",whatsapp:'WhatsApp mobile',password:'Password',passwordConfirmation:'Password confirmation',firstName:'First name',lastName:'Last name',gender:'Gender',age:'Age',qualification:'Qualification',state:'State',district:'District',currentLocation:'Current location',permanentLocation:'Permanent location',preferredLocations:'Preferred job location',skills:'Skills',salary:'Expected salary',availability:'Availability',industry:'Preferred industry',languages:'Languages',terms:'Terms acceptance',privacy:'Privacy acceptance'};

const serverKeys={first_name:'firstName',last_name:'lastName',alternate_mobile:'alternate',password_confirmation:'passwordConfirmation',current_location:'currentLocation',permanent_location:'permanentLocation',preferred_locations:'preferredLocations',relocation_preference:'relocation',experience_type:'experienceType',experience_details:'experienceDetails',expected_monthly_salary:'salary',preferred_industry:'industry',training_status:'trainingStatus',training_partner:'trainingPartner',training_center:'trainingCenter',batch_code:'batchCode',batch_end_date:'batchEndDate',aadhaar_number:'aadhaar',terms_accepted:'terms',privacy_accepted:'privacy',qualification_option_id:'qualification',state_id:'state',district_id:'district',experience_level_option_id:'experienceType',industry_option_id:'industry',language_option_ids:'languages'};

const stepFor={whatsapp:0,email:0,password:0,passwordConfirmation:0,firstName:1,lastName:1,alternate:1,photo:1,gender:1,age:1,qualification:1,state:2,district:2,currentLocation:2,permanentLocation:2,preferredLocations:2,relocation:2,skills:3,experienceType:3,experienceDetails:3,salary:3,availability:3,industry:3,languages:3,trainingStatus:4,trainingPartner:4,trainingCenter:4,batchCode:4,batchEndDate:4,aadhaar:4,resume:4,certificate:4,terms:5,privacy:5};

const draftTokenKey='exo-candidate-draft-token';

const localDraftKey='exo-candidate-registration-safe-v1';

const safeLocalFields=['experienceType','relocation','availability','industry','languages','trainingStatus'];

const safeDraft=data=>{const{password,passwordConfirmation,aadhaar,terms,privacy,...safe}=data;return safe};

const persistSafeDraft=(data,step)=>{try{localStorage.setItem(localDraftKey,JSON.stringify({...Object.fromEntries(safeLocalFields.map(key=>[key,data[key]])),lastStep:step}))}catch{}};



export default function CandidateRegistration({mode='public',verifiedPhone='',verificationToken=''}){

  const nav=useNavigate(),toast=useToast();

  const inviteToken=new URLSearchParams(window.location.search).get('invite')||'';

  const [invite,setInvite]=useState(null),[inviteError,setInviteError]=useState('');

  useEffect(()=>{if(inviteToken)axios.get('/api/candidate-invite',{params:{token:inviteToken}}).then(({data:r})=>{setInvite(r);setData(d=>({...d,trainingStatus:'Ongoing',trainingPartner:r.center.partner_name||'',trainingCenter:r.center.name,batchCode:'',batchEndDate:''}))}).catch(e=>setInviteError(publicAuthError(e,'Invalid invitation.')))},[]);

  const preview=new URLSearchParams(window.location.search).get('test')==='1';

  const[masters,setMasters]=useState(null),[districts,setDistricts]=useState([]),[step,setStep]=useState(0),[data,setData]=useState({...empty,whatsapp:verifiedPhone}),[files,setFiles]=useState({}),[errors,setErrors]=useState({}),[busy,setBusy]=useState(false),[savingDraft,setSavingDraft]=useState(false),[savedAt,setSavedAt]=useState(''),[result,setResult]=useState(null),[message,setMessage]=useState('');

  useEffect(()=>{if(preview)return;try{localStorage.removeItem('exo-candidate-registration');const saved=JSON.parse(localStorage.getItem(localDraftKey)||'{}');setData(current=>({...current,...Object.fromEntries(safeLocalFields.filter(key=>Object.hasOwn(saved,key)).map(key=>[key,saved[key]])),...(verifiedPhone?{whatsapp:verifiedPhone}:{})}));setStep(Math.min(5,Number(saved.lastStep)||0))}catch{}let token='';try{token=sessionStorage.getItem(draftTokenKey)||'';const legacy=localStorage.getItem(draftTokenKey);if(!token&&legacy){token=legacy;sessionStorage.setItem(draftTokenKey,legacy)}localStorage.removeItem(draftTokenKey)}catch{}if(!token)return;axios.get(`/api/candidate-drafts/${encodeURIComponent(token)}`).then(({data:response})=>{setData(current=>({...current,...response.draft.data,whatsapp:verifiedPhone||response.draft.data.whatsapp,password:'',passwordConfirmation:'',aadhaar:'',terms:false,privacy:false}));setStep(Math.min(5,Number(response.draft.last_step)||0));setSavedAt(response.draft.saved_at);toast('Draft restored � re-enter your password to continue securely')}).catch(()=>{try{sessionStorage.removeItem(draftTokenKey)}catch{}})},[]);

  useEffect(()=>{axios.get('/api/master-data').then(({data})=>setMasters(data)).catch(()=>setMessage('Form choices could not be loaded. Refresh the page.'))},[]);

  useEffect(()=>{const state=masters?.states.find(x=>x.name===data.state);if(!state){setDistricts([]);return}axios.get(`/api/master-data/states/${state.slug}/districts`).then(({data})=>setDistricts(data.districts)).catch(()=>setDistricts([]))},[masters,data.state]);

  useEffect(()=>{if(invite)setData(d=>({...d,trainingStatus:'Ongoing',trainingPartner:invite.center.partner_name||'',trainingCenter:invite.center.name}))},[invite,data.trainingStatus,data.trainingPartner,data.trainingCenter]);

  const validationRef=useValidationFocus(errors,message);
  const set=(key,value)=>{if(key==='whatsapp'&&verifiedPhone)return;setData(d=>({...d,[key]:value}));setErrors(e=>({...e,[key]:undefined}));setMessage('')};

  const stepErrors=(step)=>{const next={};required[step].forEach(key=>{if(!data[key]||(typeof data[key]==='string'&&!data[key].trim())||(Array.isArray(data[key])&&!data[key].length))next[key]=[`${labels[key]} is required.`]});if(step===0&&data.whatsapp&&!/^\d{10}$/.test(data.whatsapp.replace(/\D/g,'')))next.whatsapp=['Enter a valid 10-digit mobile number.'];if(step===0&&data.password&&data.password.length<8)next.password=['Use at least 8 characters.'];if(step===0&&data.password!==data.passwordConfirmation)next.passwordConfirmation=['Passwords do not match.'];if(step===3&&data.experienceType==='Experienced'&&!data.experienceDetails.trim())next.experienceDetails=['Enter your experience details.'];if(step===4&&data.trainingStatus!=='Not enrolled'){['trainingPartner','trainingCenter','batchCode','batchEndDate'].forEach(key=>{if(!data[key]&&key!=='trainingPartner'&&!(invite&&key==='batchEndDate'))next[key]=[`${labels[key]||key} is required.`]})}return next};

  const advance=()=>{
    const next=stepErrors(step);setErrors(next);
    if(!Object.keys(next).length){setStep(x=>x+1);requestAnimationFrame(()=>validationRef.current?.scrollIntoView({block:'start'}))}
  };

  const saveDraft=async()=>{if(mode!=='public'){setMessage('Draft saving is available on public candidate registration.');return}persistSafeDraft(data,step);setSavingDraft(true);setMessage('');try{let token='';try{token=sessionStorage.getItem(draftTokenKey)||''}catch{}const response=await axios.post('/api/candidate-drafts',{token:token||undefined,last_step:step,registration_source:'public',data:safeDraft(data)});try{sessionStorage.setItem(draftTokenKey,response.data.draft.token)}catch{}setSavedAt(response.data.draft.saved_at);toast('Draft saved securely for 30 days. Password, Aadhaar and files are not saved.')}catch(error){setMessage(publicAuthError(error,'Your safe preferences were saved on this device, but the encrypted server draft could not be saved. Please retry while connected.'))}finally{setSavingDraft(false)}};

  const submit=async()=>{if(mode!=='public'){setMessage('This registration mode is not connected to the public candidate account endpoint.');return}for(let index=0;index<steps.length;index++){
    const next=stepErrors(index);
    if(Object.keys(next).length){setErrors(next);setStep(index);return}
  }
  setErrors({});setBusy(true);setMessage('');const form=new FormData();const stateOption=masters?.states.find(x=>x.name===data.state),districtOption=districts.find(x=>x.name===data.district);const masterOption=(type,name)=>masters?.[type].find(x=>x.name===name)?.id||'';const payload={qualification_option_id:masterOption('qualifications',data.qualification),state_id:stateOption?.id||'',district_id:data.districtCustom?'':districtOption?.id||'',district_is_custom:Number(Boolean(data.districtCustom)),experience_level_option_id:masterOption('experience_levels',data.experienceType),industry_option_id:masterOption('industries',data.industry),language_option_ids:masters?.languages.filter(x=>data.languages.includes(x.name)).map(x=>x.id)||[],first_name:data.firstName,last_name:data.lastName,whatsapp:verifiedPhone||data.whatsapp,verification_token:verificationToken,alternate_mobile:data.alternate,email:data.email,password:data.password,password_confirmation:data.passwordConfirmation,gender:data.gender,age:data.age,qualification:data.qualification,state:data.state,district:data.district,current_location:data.currentLocation,permanent_location:data.permanentLocation,preferred_locations:data.preferredLocations.split(';').map(x=>x.trim()).filter(Boolean),relocation_preference:data.relocation,skills:data.skills,experience_type:data.experienceType,experience_details:data.experienceDetails,expected_monthly_salary:String(data.salary).replace(/\D/g,''),availability:data.availability,preferred_industry:data.industry,languages:data.languages,training_status:data.trainingStatus,training_partner:data.trainingPartner,training_center:data.trainingCenter,batch_code:data.batchCode,batch_end_date:data.batchEndDate,aadhaar_number:data.aadhaar,location_consent:Number(data.locationConsent),photo_consent:Number(data.photoConsent),call_consent:Number(data.callConsent),sms_consent:Number(data.smsConsent),whatsapp_consent:Number(data.whatsappConsent),email_consent:Number(data.emailConsent),terms_accepted:Number(data.terms),privacy_accepted:Number(data.privacy),registration_source:mode,invite_token:inviteToken,draft_token:(()=>{try{return sessionStorage.getItem(draftTokenKey)||''}catch{return ''}})()};Object.entries(payload).forEach(([key,value])=>Array.isArray(value)?value.forEach(v=>form.append(`${key}[]`,v)):form.append(key,value??''));Object.entries(files).forEach(([key,value])=>value&&form.append(key,value));try{const response=await axios.post('/api/candidates',form);try{sessionStorage.removeItem(draftTokenKey)}catch{}try{localStorage.removeItem(draftTokenKey);localStorage.removeItem(localDraftKey);localStorage.removeItem('exo-candidate-registration')}catch{}setResult(response.data.candidate)}catch(error){const raw=publicAuthFields(error),mapped={};Object.entries(raw).forEach(([key,value])=>mapped[serverKeys[key]||key]=value);setErrors(mapped);setMessage(publicAuthError(error,'Registration could not be completed. Please try again.'));const invalidStep=Object.keys(mapped).map(key=>stepFor[key]).filter(Number.isInteger).sort((a,b)=>a-b)[0];if(invalidStep!==undefined)setStep(invalidStep)}finally{setBusy(false)}};

  const successCandidate=result||(preview?{first_name:'Shubham',candidate_code:'EXO-CAN-PREVIEW'}:null);

  if(successCandidate)return <main className="reg-success"><section className="success-card">

    <img className="success-confetti-overlay" src="/success-confetti.svg" alt="" aria-hidden="true"/>

    <div className="success-check-wrap"><span className="success-check-halo"/><span className="success-check-icon"><CheckCircle2/></span><i className="success-spark success-spark-one"/><i className="success-spark success-spark-two"/><i className="success-spark success-spark-three"/></div>

    <span className="success-label">REGISTRATION COMPLETE</span>

    <h1>Welcome to EXOWORK,<br/>{successCandidate.first_name}.</h1>

    <p className="success-message">Your profile is ready. Explore roles that match your skills and preferences, and take a look at what comes next.</p>

    <div className="success-id"><span>YOUR EXO ID</span><strong>{successCandidate.candidate_code}</strong></div>

    <button className="success-cta" onClick={()=>nav(mode==='public'?'/candidate/dashboard':'/admin/candidates')}>{mode==='public'?'Explore my dashboard':'Continue to candidate list'}<ArrowRight/></button>

    <p className="success-secure"><ShieldCheck/>Your information is stored securely.</p>

  </section></main>;

  return <div className={'candidate-register '+(mode==='public'?'public-reg auth-registration':'embedded-reg')}>

    <header className="reg-top"><Link to={mode==='public'?'/':'/admin/candidates'}><ArrowLeft/>Exit registration</Link><div className="reg-brand"><BrandLogo/></div><div className="draft-status">{savedAt&&<small>Saved {new Date(savedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small>}<button type="button" className="btn ghost reg-draft-top" disabled={savingDraft} onClick={saveDraft}><Save/>{savingDraft?'Saving…':'Save draft'}</button></div></header>

    <main><aside className="reg-aside"><span className="reg-kicker">{mode==='public'?'CANDIDATE REGISTRATION':'ADMIN ENTRY'}</span><h1>Create your work profile.</h1><p>Add your details to find suitable opportunities.</p><div className="reg-progress"><div><b>{Math.round((step+1)/steps.length*100)}%</b><span>Profile setup</span></div><i><em style={{width:`${Math.round((step+1)/steps.length*100)}%`}}/></i></div><nav>{steps.map(([name,Icon],index)=><button type="button" key={name} className={index<step?'done':index===step?'active':''} onClick={()=>index<step&&setStep(index)}><span>{index<step?<CheckCircle2/>:<Icon/>}</span><div><b>{name}</b><small>{index<step?'Completed':index===step?'In progress':'Next step'}</small></div></button>)}</nav><div className="privacy-note"><ShieldCheck/><p>Your profile is shared only through authorized hiring workflows.</p></div></aside>

      <section className="reg-form" ref={validationRef}>{verifiedPhone&&<VerifiedNumber phone={verifiedPhone}/>}<div className="reg-form-head"><span>STEP {step+1} OF {steps.length}</span><h2>{steps[step][0]}</h2><p>{['Create secure access using your WhatsApp-active mobile.','Add identity and optional profile details.','Set address and job-location preferences.','Describe skills, experience and work preferences.','Connect training details and protected documents.','Choose communication channels and review.'][step]}</p></div>

        {step===0&&<div className="reg-fields"><Field disabled={!!verifiedPhone} name="whatsapp" label="WhatsApp-active mobile" value={data.whatsapp} set={set} error={errors.whatsapp}/><Field name="email" label="Email address" type="email" value={data.email} set={set} error={errors.email} optional/><Field name="password" label="Create password" type="password" value={data.password} set={set} error={errors.password}/><Field name="passwordConfirmation" label="Confirm password" type="password" value={data.passwordConfirmation} set={set} error={errors.passwordConfirmation}/></div>}

        {step===1&&<div className="reg-fields"><Field name="firstName" label="First name" value={data.firstName} set={set} error={errors.firstName}/><Field name="lastName" label="Last name" value={data.lastName} set={set} error={errors.lastName}/><Field name="alternate" label="Calling / alternate mobile" value={data.alternate} set={set} error={errors.alternate} optional/><Select name="gender" label="Gender" value={data.gender} set={set} error={errors.gender} options={['','Female','Male','Other','Prefer not to say']}/><Field name="age" label="Age in completed years" type="number" value={data.age} set={set} error={errors.age}/><Select name="qualification" label="Highest qualification" value={data.qualification} set={set} error={errors.qualification} options={['',...(masters?.qualifications.map(x=>x.name)||[])]}/><File name="photo" error={errors.photo} clearError={()=>setErrors(e=>({...e,photo:undefined}))} label="Profile photograph" accept="image/jpeg,image/png,image/webp" setFiles={setFiles} hint="JPG, PNG or WebP · maximum 3 MB"/></div>}

        {step===2&&<div className="reg-fields"><Select name="state" error={errors.state} label="State" value={data.state} set={(key,value)=>{setData(d=>({...d,state:value,district:'',districtCustom:false}));setErrors(e=>({...e,state:undefined,district:undefined}))}} options={['',...(masters?.states.map(x=>x.name)||[])]}/><Select name="district" label="District" value={data.districtCustom?'__other__':data.district} set={(key,value)=>{setData(d=>({...d,district:value==='__other__'?'':value,districtCustom:value==='__other__'}));setErrors(e=>({...e,district:undefined}))}} error={errors.district} options={['',...districts.map(x=>x.name),'__other__']}/>{data.districtCustom&&<Field name="district" label="Enter district name" value={data.district} set={set} error={errors.district}/>}<Field name="currentLocation" label="Current location / city or block" value={data.currentLocation} set={set} error={errors.currentLocation}/><Field name="permanentLocation" label="Permanent location" value={data.permanentLocation} set={set} error={errors.permanentLocation}/><Field name="preferredLocations" label="Preferred job locations" value={data.preferredLocations} set={set} error={errors.preferredLocations} wide hint="Separate multiple locations with a semicolon"/><Select name="relocation" error={errors.relocation} label="Willing to relocate?" value={data.relocation} set={set} options={['No','Yes - within district','Yes - within state','Yes - anywhere in India']}/><Toggle label="Use current location for recommendations" checked={data.locationConsent} onChange={v=>set('locationConsent',v)}/></div>}

        {step===3&&<div className="reg-fields"><Field name="skills" label="Specific skills" value={data.skills} set={set} error={errors.skills} wide textarea/><Select name="experienceType" error={errors.experienceType} label="Experience level" value={data.experienceType} set={set} options={['',...(masters?.experience_levels.map(x=>x.name)||[])]}/>{data.experienceType==='Experienced'&&<Field name="experienceDetails" label="Experience details" value={data.experienceDetails} set={set} error={errors.experienceDetails}/>}<Field name="salary" label="Expected monthly salary" type="number" value={data.salary} set={set} error={errors.salary}/><Select name="availability" error={errors.availability} label="Available / interested for job?" value={data.availability} set={set} options={['Yes','No','Available after training']}/><Select name="industry" label="Preferred industry" value={data.industry} set={set} error={errors.industry} options={['',...(masters?.industries.map(x=>x.name)||[])]}/><div className="form-label language-box wide" data-invalid={!!errors.languages}><span>Languages known <em>*</em></span>{(masters?.languages.map(x=>x.name)||[]).map(language=><label key={language}><input type="checkbox" checked={data.languages.includes(language)} onChange={e=>set('languages',e.target.checked?[...data.languages,language]:data.languages.filter(x=>x!==language))}/>{language}</label>)}{errors.languages&&<small className="reg-error">{errors.languages[0]}</small>}</div></div>}

        {step===4&&<div className="reg-fields">{invite&&<p className="wide">Registering with {invite.center.name}. Your center and ongoing training status are fixed by this invitation.</p>}<Select disabled={!!invite} name="trainingStatus" error={errors.trainingStatus} label="Training status" value={data.trainingStatus} set={set} options={['Not enrolled','Ongoing','Completed']}/>{data.trainingStatus!=='Not enrolled'&&<><Field disabled={!!invite} name="trainingPartner" label="Training partner" value={data.trainingPartner} set={set} error={errors.trainingPartner}/><Field disabled={!!invite} name="trainingCenter" label="Training center" value={data.trainingCenter} set={set} error={errors.trainingCenter}/>{invite?<label className="form-label reg-field" data-invalid={!!errors.batchCode}><span>Training batch *</span><select value={data.batchCode} onChange={e=>{const b=invite.batches.find(b=>b.code===e.target.value);set('batchCode',b?.code||'');set('batchEndDate',b?.ends_on||'')}}><option value="">Select batch</option>{invite.batches.map(b=><option key={b.id} value={b.code}>{b.code}</option>)}</select>{errors.batchCode&&<small className="reg-error">{errors.batchCode[0]}</small>}</label>:<Field name="batchCode" label="Batch code" value={data.batchCode} set={set} error={errors.batchCode}/>}<Field disabled={!!invite} name="batchEndDate" label="Batch end date" type="date" value={data.batchEndDate} set={set} error={errors.batchEndDate}/></>}<Field name="aadhaar" label="Aadhaar number" value={data.aadhaar} set={set} error={errors.aadhaar} optional hint="Optional; encrypted at rest and excluded from responses"/><File name="resume" error={errors.resume} clearError={()=>setErrors(e=>({...e,resume:undefined}))} label="Existing resume" accept=".pdf,.doc,.docx" setFiles={setFiles} hint="PDF or DOCX · maximum 5 MB"/><File name="certificate" error={errors.certificate} clearError={()=>setErrors(e=>({...e,certificate:undefined}))} label="Qualification / training certificate" accept=".pdf,.jpg,.jpeg,.png" setFiles={setFiles} hint="PDF or image · maximum 5 MB"/></div>}

        {step===5&&<div className="consent-review"><div className="review-summary"><h3>Candidate profile summary</h3><div><span>Name<b>{data.firstName} {data.lastName}</b></span><span>WhatsApp<b>{data.whatsapp}</b></span><span>Location<b>{data.currentLocation}, {data.district}</b></span><span>Job preference<b>{data.industry} · ₹{data.salary}</b></span><span>Training<b>{data.trainingStatus}</b></span><span>Available<b>{data.availability}</b></span></div></div><h3>Communication preferences</h3><div className="consent-channels">{[['callConsent','Phone calls'],['smsConsent','SMS alerts'],['whatsappConsent','WhatsApp messages'],['emailConsent','Email updates']].map(([key,label])=><label key={key}><span><ShieldCheck/></span><div><b>{label}</b><small>Jobs and interview updates</small></div><input type="checkbox" checked={data[key]} onChange={e=>set(key,e.target.checked)}/></label>)}</div><Legal checked={data.terms} onChange={v=>set('terms',v)} error={errors.terms}>I agree to the Terms & Conditions and candidate-job matching processing.</Legal><Legal checked={data.privacy} onChange={v=>set('privacy',v)} error={errors.privacy}>I accept the Privacy Policy and understand my data rights.</Legal><div className="consent-proof"><ShieldCheck/><p>Consent evidence stores notice version 1.0, timestamp, registration source and selected channels.</p></div></div>}

        {inviteError&&<div role="alert">{inviteError}</div>}{message&&<div className="reg-submit-error" role="alert">{message}</div>}

        <footer className="reg-footer"><button type="button" className="btn ghost" onClick={()=>step?setStep(x=>x-1):nav(-1)}><ArrowLeft/>{step?'Previous':'Cancel'}</button><div><button type="button" className="btn ghost" disabled={savingDraft} onClick={saveDraft}><Save/>{savingDraft?'Saving…':'Save draft'}</button><button type="button" className="btn primary" disabled={busy||!masters||!!inviteError||(!!inviteToken&&!invite)} onClick={step<5?advance:submit}>{busy?'Creating profile…':step===5?'Create candidate profile':'Continue'}{!busy&&<ArrowRight/>}</button></div></footer>

      </section></main>

  </div>;

}



const fieldPlaceholders={whatsapp:'10-digit WhatsApp-active mobile',email:'name@example.com',password:'Minimum 8 characters',passwordConfirmation:'Re-enter your password',firstName:'Enter first name',lastName:'Enter last name',alternate:'10-digit alternate mobile, if available',age:'Age in completed years',currentLocation:'Enter city, town or block',permanentLocation:'Enter permanent location',preferredLocations:'For example, Jaipur; Delhi',skills:'For example, machine operation and quality checks',experienceDetails:'Describe your previous work',salary:'Expected amount per month',trainingPartner:'Enter training partner name',trainingCenter:'Enter training center name',batchCode:'Enter batch code',aadhaar:'12-digit number, if you choose to provide it'};

function Field({name,label,value,set,error,type='text',optional=false,wide=false,hint,textarea=false,disabled=false}){return <label className={`form-label reg-field ${wide?'wide ':''}${error?'has-error':''}`}><span>{label}{!optional&&<em>*</em>}</span>{textarea?<textarea rows="3" value={value} placeholder={fieldPlaceholders[name]} onChange={e=>set(name,e.target.value)}/>:<input disabled={disabled} type={type} value={value} placeholder={type==='date'?undefined:fieldPlaceholders[name]} onChange={e=>set(name,e.target.value)}/>} {hint&&<small>{hint}</small>}{error&&<small className="reg-error">{error[0]}</small>}</label>}

function Select({name,label,value,set,error,options,disabled=false}){if(name==='state')return <label className={`form-label reg-field ${error?'has-error':''}`}><span>{label}<em>*</em></span><SelectOther name={name} required value={value} onChange={e=>set(name,e.target.value)}>{options.map(x=><option key={x} value={x}>{x||'Select state'}</option>)}</SelectOther>{error&&<small className="reg-error">{error[0]}</small>}</label>;return <label className={`form-label reg-field ${error?'has-error':''}`}><span>{label}<em>*</em></span><select disabled={disabled} value={value} onChange={e=>set(name,e.target.value)}>{options.map(x=><option key={x} value={x}>{x==='__other__'?'Other — enter manually':x||`Select ${label.toLowerCase()}`}</option>)}</select>{error&&<small className="reg-error">{error[0]}</small>}</label>}

function File({name,label,accept,setFiles,hint,error,clearError}){const[fileName,setFileName]=useState('');return <label className="form-label file-box" data-invalid={!!error}><Upload/><div><span>{label}</span><small>{fileName||hint}</small>{error&&<small className="reg-error">{error[0]}</small>}</div><b>Browse</b><input type="file" accept={accept} onChange={e=>{const file=e.target.files?.[0];clearError();setFileName(file?.name||'');setFiles(current=>({...current,[name]:file}))}}/></label>}

function Toggle({label,checked,onChange}){return <div className="location-permission wide"><ShieldCheck/><div><b>{label}</b><p>You can change this preference later.</p></div><label className="switch"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><i/></label></div>}

function Legal({checked,onChange,error,children}){return <><label className="legal-check" data-invalid={!!error}><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span>{children}</span></label>{error&&<small className="reg-error">{error[0]}</small>}</>}
