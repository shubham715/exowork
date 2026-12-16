import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React, {createContext, useContext, useEffect, useRef, useState} from 'react';
import axios from 'axios';
import {useLocation} from 'react-router-dom';
import {createPortal} from 'react-dom';
import {Modal} from './UI';
import {ArrowLeft, LogIn, ShieldCheck} from 'lucide-react';
import './impersonation.css';

const SupportContext = createContext(null);
export function ImpersonationProvider({children}) {
    const {t} = useTranslation();
    const {pathname}=useLocation();
    const [status,setStatus] = useState(null), [busy,setBusy] = useState(false), [error,setError] = useState('');
    const previous = useRef(false);
    useEffect(()=>{
        let alive=true, pending=false;
        const load=async()=>{
            if(pending)return;pending=true;
            try {
                const {data}=await axios.get('/auth/impersonation');if(!alive)return;
                const prefix=data.session?.type==='candidate'?'/candidate':data.session?.type==='center'?'/center':'/employer';
                if(data.active && !window.location.pathname.startsWith(prefix+'/')) {window.location.assign(prefix+(data.session?.type==='candidate'?'/opportunities':'/dashboard'));return;}
                if(previous.current && !data.active){window.location.assign(data.can_impersonate?'/admin/dashboard':'/admin225');return;}
                previous.current=data.active;setStatus(current => JSON.stringify(current) === JSON.stringify(data) ? current : data);
            }catch(e){if(alive && previous.current && e.response?.status===401)window.location.assign('/admin225');}
            finally{pending=false;}
        };
        const focus=()=>{if(document.visibilityState==='visible')load();};
        load();const timer=setInterval(focus,30000);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
        return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);};
    },[pathname]);
    const stop=async()=>{if(busy)return;setBusy(true);setError('');try{const {data}=await axios.post('/auth/impersonation/stop');window.location.assign(data.destination);}catch(e){setError(e.response?.data?.message||'Could not return to admin. Try again.');if(e.response?.status===401)window.location.assign('/admin225');setBusy(false);}};
    const session=status?.session;
    return <SupportContext.Provider value={status}><div className={status?.active?'impersonation-active':''}>{status?.active&&<div className="impersonation-bar" role="region" aria-label={t("Admin support session")}><ShieldCheck size={12}/><span>{t("You are logged in as ")}<b>{session.name}</b><span className="impersonation-organization">{session.organization?' · '+session.organization:''}</span></span><small>{session.expired?t("Session expired"):t("Acting as user")}</small><button disabled={busy} onClick={stop}><ArrowLeft size={12}/>{busy?t("Returning…"):t("Back to admin panel")}</button></div>}{error&&<div className="impersonation-error" role="alert">{error}<button onClick={stop}>{t("Retry")}</button></div>}{children}</div></SupportContext.Provider>;
}

export function ImpersonateButton({type,id,name,disabled=false}) {
    const {t} = useTranslation();
    const status=useContext(SupportContext), [busy,setBusy]=useState(false), [error,setError]=useState('');
    const [confirm,setConfirm]=useState(false), [password,setPassword]=useState('');
    if(!status?.can_impersonate || status.active)return null;
    const close=()=>{if(busy)return;setConfirm(false);setPassword('');setError('');};
    const start=async(adminPassword='')=>{
        if(busy)return;setBusy(true);setError('');
        try {
            const {data}=await axios.post('/auth/impersonation/start',{type,id,...(adminPassword?{admin_password:adminPassword}:{})});
            setPassword('');window.location.assign(data.destination);
        } catch(e) {
            if(e.response?.data?.code==='admin_reauthentication_required'){setConfirm(true);setPassword('');}
            else setError(e.response?.data?.errors?.admin_password?.[0]||e.response?.data?.message||'Could not open this account.');
            setBusy(false);
        }
    };
    return <span className="impersonate-action">
        <button type="button" className="impersonate-button" onClick={()=>start()} disabled={disabled||busy} aria-label={`Log in as ${name}`} title={t("Act as this user")}><LogIn size={13}/>{busy?t("Opening…"):t("Log in as")}</button>
        {error&&!confirm&&createPortal(<div role="alert" className="impersonate-action-error">{error}<button onClick={()=>setError('')} aria-label={t("Dismiss login error")}>×</button></div>,document.body)}
        {confirm&&createPortal(<Modal open onClose={close} title={t("Confirm your admin password")} sub={`Verify your admin login to continue as ${name}.`} className="impersonation-confirm">
            <form onSubmit={event=>{event.preventDefault();start(password);}}>
                <label className="field-label">{t("Admin password")}<input type="password" autoComplete="current-password" required value={password} onChange={event=>setPassword(event.target.value)} disabled={busy}/></label>
                {error&&<p className="impersonation-password-error" role="alert">{error}</p>}
                <div className="modal-actions"><button type="button" className="btn ghost" onClick={close} disabled={busy}>{t("Cancel")}</button><button type="submit" className="btn primary" disabled={busy||!password}>{busy?t("Opening…"):t("Confirm & log in as")}</button></div>
            </form>
        </Modal>,document.body)}
    </span>;
}
