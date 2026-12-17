import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React,{useId} from 'react';
import {BriefcaseBusiness,GraduationCap,UserRound} from 'lucide-react';
import './work-status-cards.css';

export default function WorkStatusCards({optional=false, value,onChange,options=['Experienced','Fresher'],error}){
 const {t} = useTranslation();
 const id=useId();const message=Array.isArray(error)?error[0]:error;
 const choices=['Experienced','Fresher',...options.filter(x=>!['Experienced','Fresher'].includes(x))].filter(x=>options.includes(x));
 return <fieldset className="reg-work-status" aria-describedby={`${id}-help${message?` ${id}-error`:''}`} aria-invalid={Boolean(message)}><legend>{t("Tell us about your work experience ")}{!optional && <em>*</em>}</legend><p id={`${id}-help`}>{t("This helps us recommend jobs suited to your experience.")}</p><div className="reg-work-status-options">{choices.map(option=>{
  const experienced=option==='Experienced',fresher=option==='Fresher';const Icon=experienced?BriefcaseBusiness:fresher?GraduationCap:UserRound;
  return <label className="reg-work-status-card" key={option}><input type="radio" name={`work-status-${id}`} value={option} checked={value===option} onChange={()=>onChange(option)} required={!optional}/><span className="reg-work-status-content"><span className="reg-work-status-icon"><Icon size={23} aria-hidden="true"/></span><strong>{experienced?t("I have work experience"):fresher?t("Fresher / student / intern"):option}</strong><small>{experienced?t("Work experience beyond internships."):fresher?t("Starting my career or internships only."):t("Choose this if it describes your experience.")}</small></span><span className="reg-work-status-radio" aria-hidden="true"/></label>
 })}</div>{message&&<small id={`${id}-error`} className="reg-error">{message}</small>}</fieldset>;
}
