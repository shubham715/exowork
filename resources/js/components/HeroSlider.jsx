import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React, {useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import axios from 'axios';
import './hero-slider.css';
import {fallbackSlides, readHeroSlides} from './hero-slide-data.js';

function HeroDescription({html, active, onExpand}) {
  const {t} = useTranslation();
  const [expanded,setExpanded]=useState(false),[overflow,setOverflow]=useState(false);
  const text=useRef(null),id=useId();
  useEffect(()=>{if(!active)setExpanded(false);},[active]);
  useLayoutEffect(()=>{
    const element=text.current;
    if(!element||!active)return;
    const measure=()=>{
      const lineHeight=parseFloat(getComputedStyle(element).lineHeight);
      setOverflow(element.scrollHeight>lineHeight*3+2);
    };
    measure();
    const observer=new ResizeObserver(measure);observer.observe(element);
    document.fonts?.ready.then(measure);
    return()=>observer.disconnect();
  },[html,active]);
  return <div className={'ex-hero-description-wrap '+(expanded?'is-expanded':'')}><div ref={text} id={id} className={'ex-hero-sub ex-hero-description '+(expanded?'is-expanded':'')} dangerouslySetInnerHTML={{__html:html}}/>{overflow&&<button type="button" className="ex-hero-read-more" aria-expanded={expanded} aria-controls={id} onClick={()=>{setExpanded(value=>!value);onExpand();}}>{expanded?t("Read less"):t("Read more")}</button>}</div>;
}

export default function HeroSlider() {
  const {t, locale} = useTranslation();
  const [slides,setSlides]=useState(fallbackSlides), [index,setIndex]=useState(0), [paused,setPaused]=useState(false), [hovered,setHovered]=useState(false);
  useEffect(()=>{let active=true;axios.get('/public-api/hero-slides', {headers:{Accept:'application/json'}}).then(({data})=>{const loaded=readHeroSlides(data);if(active){setSlides(loaded);setIndex(0)}}).catch(()=>{if(active)setSlides(fallbackSlides)});return()=>{active=false}},[]);
  useEffect(()=>{if(slides.length<2||paused||hovered||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=setInterval(()=>{if(!document.hidden)setIndex(i=>(i+1)%slides.length)},6000);return()=>clearInterval(timer)},[slides.length,paused,hovered,index]);
  const touchStart=useRef(null);
  if(!slides.length)return null;
  const title = slide => (locale === 'hi' && slide.title_hi) || t(slide.title);
  const subtitle = slide => (locale === 'hi' && slide.subtitle_hi) || t(slide.subtitle);
  const move=step=>{setPaused(true);setIndex(i=>(i+step+slides.length)%slides.length);};
  return <section className="ex-hero" aria-label={t("EXOWORK highlights")} aria-roledescription="carousel" onTouchStart={e=>{touchStart.current={x:e.touches[0].clientX,y:e.touches[0].clientY};}} onTouchEnd={e=>{const start=touchStart.current;touchStart.current=null;if(!start)return;const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3)move(dx<0?1:-1);}} onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={()=>setHovered(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHovered(false)}}>
    <div className="ex-hero-bg"><i className="b1"/><i className="b2"/><i className="b3"/><b/></div>
    <div className="ex-wrap ex-hero-grid">
      <div className="ex-slider-copy">
        <div className="ex-slide-copy-stack" aria-live={paused?'polite':'off'}>{slides.map((slide,i)=><div className={'ex-slide-copy '+(i===index?'is-active':'')} key={slide.id} aria-hidden={i!==index} role="group" aria-roledescription="slide" aria-label={t('{current} of {total}', {current: i+1, total: slides.length})}><h1>{title(slide)}</h1><HeroDescription html={subtitle(slide)} active={i===index} onExpand={()=>setPaused(true)}/></div>)}</div>
        <div className="ex-actions ex-hero-desktop-actions"><a className="ex-btn grad" href="/register/candidate">{t("Join EXOWORK")}</a><a className="ex-btn ghost" href="#pipeline">{t("See how it works")}</a></div>
        <div className="ex-actions ex-hero-mobile-actions"><a className="ex-btn grad" href="/login?role=candidate">{t("Candidate Login")}</a></div>
        {slides.length>1&&<div className="ex-hero-pagination" role="group" aria-label={t("Choose a highlight")}>{slides.map((slide,i)=><button type="button" className={index===i?'is-active':''} aria-label={t('Go to slide {number}: {title}', {number: i+1, title: title(slide)})} aria-current={index===i?'true':undefined} onClick={()=>{setPaused(true);setIndex(i);}} key={slide.id}><span/></button>)}</div>}
      </div>
      <div className="ex-hero-image ex-slide-image-stack">{slides.map((slide,i)=><img key={slide.id} className={i===index?'is-active':''} src={slide.image_url} alt={i===index?(title(slide)):''} aria-hidden={i!==index}/>)}</div>
    </div>
  </section>;
}
