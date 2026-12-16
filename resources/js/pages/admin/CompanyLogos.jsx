import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React, {useEffect, useRef, useState} from 'react';
import axios from 'axios';
import {UploadCloud, ImagePlus, Images, X, Trash2, Check, Loader2, Plus} from 'lucide-react';
import './company-logos.css';

export default function CompanyLogos() {
  const {t} = useTranslation();
  const [logos,setLogos]=useState([]), [pending,setPending]=useState([]), [busy,setBusy]=useState(false), [removing,setRemoving]=useState(null), [dragging,setDragging]=useState(false), [loading,setLoading]=useState(true), [error,setError]=useState(''), [notice,setNotice]=useState('');
  const input=useRef(null), previews=useRef(new Set());
  const headers=()=>({'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content});
  const load=async()=>{const {data}=await axios.get('/public-api/company-logos');setLogos(data.logos);};
  useEffect(()=>{load().catch(()=>setError('Could not load logos. Please refresh to try again.')).finally(()=>setLoading(false));return()=>previews.current.forEach(url=>URL.revokeObjectURL(url));},[]);
  function choose(files) {
    setError('');setNotice('');
    const next=[], errors=[];
    for(const file of files) {
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)){errors.push(`${file.name}: choose a PNG, JPG or WebP image.`);continue;}
      if(file.size>2*1024*1024){errors.push(`${file.name}: maximum file size is 2 MB.`);continue;}
      if(pending.length+next.length>=20){errors.push('Upload up to 20 logos at a time.');break;}
      if([...pending,...next].some(item=>item.file.name===file.name&&item.file.size===file.size&&item.file.lastModified===file.lastModified))continue;
      const url=URL.createObjectURL(file);previews.current.add(url);next.push({file,url});
    }
    setPending(current=>[...current,...next]);setError(errors.join(' '));
  }
  function discard(url){URL.revokeObjectURL(url);previews.current.delete(url);setPending(current=>current.filter(item=>item.url!==url));}
  async function upload(){
    setBusy(true);setError('');setNotice('');
    try{const data=new FormData();pending.forEach(item=>data.append('images[]',item.file));const {data:result}=await axios.post('/admin-api/company-logos',data,{headers:headers()});pending.forEach(item=>{URL.revokeObjectURL(item.url);previews.current.delete(item.url);});setLogos(current=>[...current,...result.logos.filter(logo=>!current.some(saved=>saved.id===logo.id))]);setPending([]);setNotice(`${result.count} ${result.count===1?'logo added':'logos added'} to your homepage.`);}
    catch(e){setError(Object.values(e.response?.data?.errors||{}).flat().join(' ')||'Could not upload logos. Please try again.');}
    finally{setBusy(false);}
  }
  async function remove(logo){
    setRemoving(logo.id);setError('');setNotice('');
    try{await axios.delete(`/admin-api/company-logos/${logo.id}`,{headers:headers()});setLogos(current=>current.filter(item=>item.id!==logo.id));setNotice('Logo removed from your homepage.');}
    catch{setError('Could not remove this logo. Please try again.');}finally{setRemoving(null);}
  }
  const disabled=busy||removing!==null;
  return <section className="logo-manager" aria-labelledby="logo-manager-title">
    <header className="logo-manager-header"><div className="logo-manager-title"><span className="logo-manager-icon"><Images size={23}/></span><div><h2 id="logo-manager-title">Homepage logos</h2><p>A moving showcase, just below your hero banner.</p></div></div><span className="logo-manager-count">{logos.length} {logos.length===1?'logo':'logos'}</span></header>
    <div className="logo-manager-body">
      <input ref={input} className="logo-manager-file" type="file" multiple accept="image/png,image/jpeg,image/webp" aria-label="Choose logo images" disabled={disabled} onChange={e=>{choose(Array.from(e.target.files));e.target.value='';}}/>
      <button type="button" disabled={disabled} className={'logo-dropzone '+(dragging?'is-dragging':'')} onClick={()=>input.current?.click()} onDragOver={e=>{e.preventDefault();if(!disabled)setDragging(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setDragging(false);}} onDrop={e=>{e.preventDefault();setDragging(false);if(!disabled)choose(Array.from(e.dataTransfer.files));}}>
        <span className="logo-dropzone-icon"><UploadCloud size={28} strokeWidth={1.6}/></span><strong>{dragging?'Drop your logos here':'Drag & drop your logos'}</strong><span>{t("or ")}<b>{t("browse files")}</b> to select multiple images</span><small>PNG, JPG or WebP · 2 MB each · Up to 20 at once</small>
      </button>
      {error&&<div className="logo-manager-error" role="alert">{error}</div>}{notice&&<div className="logo-manager-notice" role="status"><Check size={16}/>{notice}</div>}
      {pending.length>0&&<div className="logo-pending"><div className="logo-gallery-heading"><div><h3>{t("Ready to upload ")}<span>{pending.length}</span></h3><p>Review your selection before adding it to the homepage.</p></div><button type="button" className="logo-text-button" disabled={disabled} onClick={()=>pending.forEach(item=>discard(item.url))}>{t("Clear selection")}</button></div><div className="logo-gallery">{pending.map(item=><article className="logo-tile is-pending" key={item.url}><div className="logo-tile-art"><img src={item.url} alt={item.file.name}/><button type="button" className="logo-remove" aria-label={`Discard ${item.file.name}`} disabled={disabled} onClick={()=>discard(item.url)}><X size={16}/></button></div><footer><span title={item.file.name}>{item.file.name}</span><small>{Math.ceil(item.file.size/1024)} KB</small></footer></article>)}</div><div className="logo-upload-actions"><span><ImagePlus size={16}/> Images only. No links or account connections.</span><button type="button" className="logo-primary-button" disabled={disabled} onClick={upload}>{busy?<Loader2 size={17} className="logo-spin"/>:<Plus size={17}/>} {busy?'Uploading…':`Upload ${pending.length} ${pending.length===1?'logo':'logos'}`}</button></div></div>}
      <div className="logo-gallery-heading logo-saved-heading"><div><h3>On your homepage</h3><p>{logos.length?'Your uploaded logos appear together in a continuous slider.':'Add your first logos to bring the showcase to life.'}</p></div>{logos.length>0&&<span className="logo-live-label"><Check size={14}/> Published</span>}</div>
      {loading?<LoadingSkeleton label="Loading your logos…"/>:logos.length>0?<div className="logo-gallery">{logos.map(logo=><article className="logo-tile" key={logo.id}><div className="logo-tile-art"><img src={logo.image_url} alt={logo.name}/><button type="button" className="logo-remove" aria-label={`Remove ${logo.name}`} disabled={disabled} onClick={()=>remove(logo)}>{removing===logo.id?<Loader2 size={16} className="logo-spin"/>:<Trash2 size={16}/>}</button></div><footer><span title={logo.name}>{logo.name}</span><Check size={14}/></footer></article>)}</div>:<div className="logo-empty"><span><Images size={28} strokeWidth={1.4}/></span><h4>Your logo collection starts here</h4><p>Upload a few images above. They’ll appear here and on your homepage.</p></div>}
    </div><footer className="logo-manager-footer"><ImagePlus size={16}/><span>For the cleanest result, use logos with transparent or white backgrounds.</span></footer>
  </section>;
}
