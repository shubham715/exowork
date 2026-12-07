import React,{useState} from 'react';
import axios from 'axios';
import {LifeBuoy} from 'lucide-react';
import {Modal} from './UI.jsx';
import './support-help.css';

export default function SupportHelp(){
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false);
  const [form,setForm]=useState({email:'',subject:'',message:''});
  const close=()=>{if(!busy)setOpen(false)};
  const update=e=>setForm({...form,[e.target.name]:e.target.value});
  async function submit(e){
    e.preventDefault();if(busy)return;setBusy(true);setError('');
    try{
      await axios.post('/support-api/requests',form,{headers:{'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content}});
      setSent(true);setForm({email:'',subject:'',message:''});
    }catch(e){setError(Object.values(e.response?.data?.errors||{}).flat()[0]||e.response?.data?.message||'Your message could not be sent. Please try again.')}
    finally{setBusy(false)}
  }
  return <><button type="button" className="role-help support-help-trigger" title="Contact EXOWORK support" onClick={()=>{setSent(false);setError('');setOpen(true)}}><LifeBuoy/><div><b>Need help?</b><small>Contact EXOWORK support</small></div></button>
    <Modal open={open} onClose={close} title="Contact EXOWORK support" sub="Send your question to the admin by email.">
      {sent?<div role="status"><p>Your message has been emailed to the admin. We can reply using the email address you provided.</p><div className="modal-actions"><button className="btn primary" onClick={close}>Done</button></div></div>:<form className="support-help-form" onSubmit={submit} aria-busy={busy}>
        <label>Your email<input type="email" name="email" autoComplete="email" required maxLength={254} value={form.email} onChange={update} disabled={busy} placeholder="Email address for replies"/></label>
        <label>Subject<input name="subject" required maxLength={150} value={form.subject} onChange={update} disabled={busy} placeholder="What do you need help with?"/></label>
        <label>Message<textarea name="message" required maxLength={5000} rows={5} value={form.message} onChange={update} disabled={busy} placeholder="Tell us how we can help"/></label>
        {error&&<p role="alert" className="support-help-error">{error}</p>}
        <div className="modal-actions"><button type="button" className="btn ghost" onClick={close} disabled={busy}>Cancel</button><button className="btn primary" disabled={busy}>{busy?'Sending…':'Send email'}</button></div>
      </form>}
    </Modal></>;
}
