import {LanguageSelector, useTranslation} from '../../i18n/LocaleProvider.jsx';
import useRegistrationDraft from '../../features/auth/useRegistrationDraft.js';
import {publicAuthError, publicAuthFields} from '../../features/auth/publicAuthError.js';
import {useValidationFocus, revealNativeError} from '../../features/auth/useValidationFocus.js';
import SelectOther from '../../components/SelectOther.jsx';
import {VerifiedNumber} from '../../features/auth/components/PhoneVerification.jsx';
import React,{useEffect,useState}from'react';
import axios from'axios';
import{Link,useNavigate}from'react-router-dom';
import{ArrowLeft,ArrowRight,Building2,ShieldCheck}from'lucide-react';
import BrandLogo from'../../components/BrandLogo.jsx';

export default function TrainingCenterRegistration({verifiedPhone="",verificationToken=""}){
 const {t} = useTranslation();
 const {data,setData,clear:clearProgress}=useRegistrationDraft('center',verifiedPhone,{center_name:'',email:'',phone:verifiedPhone,state:'',district:'',password:'',password_confirmation:''});
 const nav=useNavigate(),[states,setStates]=useState([]),[districts,setDistricts]=useState([]),[errors,setErrors]=useState({}),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{axios.get('/api/master-data').then(({data:r})=>setStates(r.states||[])).catch(()=>setMessage('Location choices could not be loaded. Refresh the page and try again.'))},[]);
 useEffect(()=>{const state=states.find(x=>x.name===data.state);if(!state){setDistricts([]);return}axios.get(`/api/master-data/states/${state.slug}/districts`).then(({data:r})=>setDistricts(r.districts||[])).catch(()=>setDistricts([]))},[states,data.state]);
 const validationRef=useValidationFocus(errors,message);
 const set=(key,value)=>{setData(d=>({...d,[key]:value}));setErrors(e=>({...e,[key]:undefined}));setMessage('')};
 const submit=async e=>{
  e.preventDefault();setBusy(true);setMessage('');setErrors({});
  const meta=document.querySelector('meta[name="csrf-token"]');
  const post=token=>axios.post('/auth/register/training-center',{...data,phone:verifiedPhone||data.phone,verification_token:verificationToken},{headers:{'X-CSRF-TOKEN':token}});
  try{
   let response;
   try{response=await post(meta?.content)}catch(err){
    if(err.response?.status!==419)throw err;
    const fresh=await axios.get('/auth/csrf-token');
    if(meta)meta.content=fresh.data.csrf_token;
    response=await post(fresh.data.csrf_token);
   }
   if(meta&&response.data.csrf_token)meta.content=response.data.csrf_token;
   clearProgress();
   nav(response.data.destination);
  }catch(err){setErrors(publicAuthFields(err));setMessage(err.response?.status===419?'Your session could not be restored. Refresh this page and try again.':publicAuthError(err,'We could not create your account. Please check the details and try again.'))}finally{setBusy(false)}
 };
 return <div className="candidate-register public-reg center-public-register auth-registration"><header className="reg-top"><Link to="/login?role=center"><ArrowLeft/>{t("Back to sign in")}</Link><Link className="reg-brand" to="/"><BrandLogo/></Link><div className="exo-reg-language"><LanguageSelector/></div></header><main><aside className="reg-aside"><span className="reg-kicker">{t("TRAINING CENTER REGISTRATION")}</span><h1>{t("Bring your center into the EXOWORK network.")}</h1><p>{t("Create your secure account first. You can complete your center profile over multiple visits.")}</p><div className="privacy-note"><ShieldCheck/><p>{t("Your progress is saved to your account. Sign in any time to continue.")}</p></div></aside><section className="reg-form"><div className="reg-form-head"><span>{t("STEP 1 OF 2 · ACCOUNT")}</span><h2>{t("Create your center account")}</h2><p>{t("For coaching centers, training institutes and individual trainers.")}</p></div>{verifiedPhone&&<VerifiedNumber phone={verifiedPhone}/>}<form ref={validationRef} className="reg-fields" onInvalid={revealNativeError} onSubmit={submit}>
  <Field name="center_name" label={t("Training center name")} placeholder={t("Name used at this training location")} data={data} set={set} errors={errors}/><Field name="email" label={t("Email")} placeholder="you@example.com" type="email" data={data} set={set} errors={errors}/><Field readOnly={!!verifiedPhone} name="phone" label={t("Mobile number")} placeholder={t("10-digit mobile number")} type="tel" data={data} set={set} errors={errors}/><SelectField name="state" label={t("State")} value={data.state} set={(key,value)=>{set(key,value);setData(d=>({...d,state:value,district:''}));setErrors(e=>({...e,state:undefined,district:undefined}))}} options={states.map(x=>x.name)} placeholder={t("Choose a state")} errors={errors}/><SelectField name="district" label={t("District")} value={data.district} set={set} options={districts.map(x=>x.name)} placeholder={data.state?t("Choose a district"):t("Select a state first")} disabled={!data.state} errors={errors}/><Field name="password" label={t("Create password")} placeholder={t("At least 8 characters")} type="password" data={data} set={set} errors={errors}/><Field name="password_confirmation" label={t("Confirm password")} placeholder={t("Enter the same password again")} type="password" data={data} set={set} errors={errors}/>
  {message&&<div className="reg-submit-error wide" role="alert">{message}</div>}<div className="center-register-footer wide"><span><ShieldCheck/>{t("Secure account setup")}</span><button className="btn primary" disabled={busy}>{busy?t("Creating account…"):t("Create account")}{!busy&&<ArrowRight/>}</button></div>
 </form></section></main></div>
}
function Field({name,label,type='text',placeholder,data,set,errors,readOnly=false}){return <label className={`form-label reg-field ${errors[name]?'has-error':''}`}><span>{label}<em>*</em></span><input readOnly={readOnly} type={type} placeholder={placeholder} value={data[name]} onChange={e=>set(name,e.target.value)} autoComplete={name.includes('password')?'new-password':name==='email'?'email':'organization'} />{errors[name]&&<small className="reg-error">{errors[name][0]}</small>}</label>}
function SelectField({name,label,value,set,options,placeholder,errors,disabled=false}){return <label className={`form-label reg-field ${errors[name]?'has-error':''}`}><span>{label}<em>*</em></span><SelectOther value={value} disabled={disabled} onChange={e=>set(name,e.target.value)}><option value="">{placeholder}</option>{options.map(x=><option key={x} value={x}>{x}</option>)}</SelectOther>{errors[name]&&<small className="reg-error">{errors[name][0]}</small>}</label>}
