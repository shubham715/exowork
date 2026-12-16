import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import axios from 'axios';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {Search, MapPin, BriefcaseBusiness} from 'lucide-react';

export default function HomepageDiscovery() {
  const {t} = useTranslation();
  const [params]=useSearchParams();
  const [logos,setLogos]=useState([]);
  const logoWindow=useRef(null),logoGroup=useRef(null);
  const [logoRepeats,setLogoRepeats]=useState(1);
  useLayoutEffect(()=>{
    if(logos.length<2||!logoWindow.current||!logoGroup.current)return;
    const measure=()=>{
      if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){setLogoRepeats(1);return;}
      const cycleWidth=logoGroup.current.getBoundingClientRect().width/logoRepeats;
      if(cycleWidth>0)setLogoRepeats(Math.max(1,Math.ceil(logoWindow.current.clientWidth/cycleWidth)));
    };
    const observer=new ResizeObserver(measure);
    observer.observe(logoWindow.current);observer.observe(logoGroup.current);
    measure();return()=>observer.disconnect();
  },[logos,logoRepeats]);
  const navigate=useNavigate();
  const [form,setForm]=useState({q:'',location:'',experience:''});
  useEffect(()=>{const controller=new AbortController();axios.get('/public-api/company-logos',{signal:controller.signal}).then(({data})=>setLogos(data.logos)).catch(()=>{});return()=>controller.abort();},[]);
  function search(page=1, values=form) {
    const query=new URLSearchParams(Object.entries(values).filter(([,value])=>value));
    query.set('browse', '1');
    navigate(`/jobs?${query}`);
    window.scrollTo(0,0);
  }
  useEffect(()=>{
    if(!['q','location','experience','workplace','job_type','browse'].some(key=>params.has(key)))return;
    const next={q:params.get('q')||'',location:params.get('location')||'',experience:params.get('experience')||'',workplace:params.get('workplace')||'',job_type:params.get('job_type')||''};
    setForm(next);search(1,next);
    document.getElementById('job-search')?.scrollIntoView({behavior:'smooth',block:'start'});
  },[params]);
  const update=e=>setForm({...form,[e.target.name]:e.target.value});
  return <>
    {logos.length>0&&<section className="ex-company-strip" aria-label={t("Company logos")}>
      <div className="ex-wrap"><div className="ex-company-heading"><span>{t("Discover companies. Find your next opportunity.")}</span></div>
      <div className="ex-logo-window" ref={logoWindow}><div className={'ex-logo-track '+(logos.length===1?'is-static':'')} style={{'--logo-duration':`${Math.max(28,logos.length*4)*logoRepeats}s`}}>
        {[0,1].map(copy=><div className="ex-logo-group" ref={copy===0?logoGroup:null} key={copy} aria-hidden={copy===1}>{Array.from({length:logoRepeats},(_,repeat)=>logos.map(logo=><div className={'ex-company-logo'+(repeat>0?' is-repeat':'')} key={`${repeat}-${logo.id}`} aria-hidden={copy===1||repeat>0}><img src={logo.image_url} alt={copy===0&&repeat===0?logo.name:''} decoding="async"/></div>))}</div>)}
      </div></div></div>
    </section>}
    <section id="job-search" className="ex-job-search">
      <div className="ex-wrap">
        <div className="ex-job-heading"><div><span>{t("YOUR NEXT OPPORTUNITY")}</span><h2>{t("Find work that fits your life.")}</h2><p>{t("A new beginning or your next career move. Search by role, skills or location.")}</p></div><span className="ex-search-illustration" aria-hidden="true"><BriefcaseBusiness/></span></div>
        <form className="ex-job-form" onSubmit={e=>{e.preventDefault();search();}} role="search" aria-label={t("Search available jobs")}>
          <label><span><Search size={17}/>{t(" What do you want to do?")}</span><input name="q" maxLength={100} value={form.q} onChange={update} placeholder={t("Job title, skill or company")}/></label>
          <label><span><MapPin size={17}/>{t(" Where would you like to work?")}</span><input name="location" maxLength={100} value={form.location} onChange={update} placeholder={t("City, district or state")}/></label>
          <label><span><BriefcaseBusiness size={17}/>{t(" Your experience")}</span><select name="experience" value={form.experience} onChange={update}><option value="">{t("All experience levels")}</option><option value="fresher">{t("Fresher / no experience")}</option><option value="experienced">{t("Experienced")}</option></select></label>
          {(form.workplace||form.job_type)&&<input type="hidden" name="category" value={form.workplace||form.job_type}/>}
          <button type="submit"><Search size={18}/>{t("Find jobs")}</button>
        </form>
        {(form.workplace||form.job_type)&&<p className="ex-active-category">{t('Showing {category} jobs', {category: t(form.workplace === 'remote' ? 'remote and hybrid' : form.job_type)})} <button type="button" onClick={()=>{const next={...form,workplace:'',job_type:''};setForm(next);search(1,next);}}>{t("Clear filter")}</button></p>}
        <div className="ex-search-suggestions"><span>{t("Try a role")}</span>{['Sales','Customer Support','Data Entry','Logistics'].map(q=><button key={q} type="button" onClick={()=>{const next={...form,q};setForm(next);search(1,next);}}>{t(q)}</button>)}<button type="button" onClick={()=>{const next={q:'',location:'',experience:''};setForm(next);search(1,next);}}>{t("Browse all jobs")}</button></div>
      </div>
    </section>
  </>;
}
