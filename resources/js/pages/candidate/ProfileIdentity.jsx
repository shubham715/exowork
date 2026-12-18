import React,{useRef,useState} from 'react';
import {useOutletContext} from 'react-router-dom';
import axios from 'axios';
import {EyeOff,MapPin,Pencil,LoaderCircle,Check} from 'lucide-react';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {WorkspaceAction} from '../../components/WorkspaceUI.jsx';
import CandidateAvatar from '../../components/CandidateIdentity.jsx';
import {useToast} from '../../App';

export default function ProfileIdentity({profile,strength,onUpdate,busy,setBusy}) {
    const {t,intlLocale}=useTranslation();
    const {candidateProfile,setPhoto}=useOutletContext();
    const toast=useToast();
    const picker=useRef(null), warning=useRef(null);
    const [error,setError]=useState('');
    const available=profile.availability==='Yes'||(profile.training_linked&&profile.availability==='Available after training');
    const photo=profile.photo_url||candidateProfile?.photo_url;
    const label=busy==='photo'?t('Saving photo...'):photo?t('Change photo'):t('Add photo');
    const location=[...new Set([profile.current_location,profile.district,profile.state].filter(Boolean))].join(', ');

    async function upload(event) {
        const file=event.target.files[0];
        event.target.value='';
        if (!file || busy) return;
        if (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3072*1024) {
            setError('Choose a JPG, PNG or WebP photo up to 3 MB.');
            return;
        }
        const body=new FormData();
        body.append('photo',file);
        setBusy('photo');
        setError('');
        try {
            const {data}=await axios.post('/candidate-api/profile/photo',body);
            if (!data.photo_url) throw new Error();
            setPhoto(data.photo_url);
            onUpdate({photo_url:data.photo_url,photo_added:true});
            toast(t('Profile photo updated.'));
        } catch(e) {
            setError(e.response?.data?.errors?.photo?.[0]||'Could not upload your photo. Please try again.');
        } finally {setBusy(false);}
    }

    async function changeAvailability(availability) {
        warning.current.close();
        setBusy('availability');
        setError('');
        try {
            const {data}=await axios.patch('/candidate-api/profile',{section:'availability',availability});
            if (data.availability!==availability) throw new Error();
            onUpdate({availability});
            toast(t('Job availability updated.'));
        } catch {
            setError('Could not update availability. Please try again.');
        } finally {setBusy(false);}
    }

    return <section className="panel profile-identity">
        <div className="identity-portrait">
            <button type="button" className="identity-photo" disabled={Boolean(busy)} aria-label={label}
                title={label} onClick={()=>picker.current.click()}>
                <CandidateAvatar src={photo}>{profile.first_name?.[0]}{profile.last_name?.[0]}</CandidateAvatar>
                <span>{busy==='photo'?<LoaderCircle size={16}/>:<Pencil size={15}/>}</span>
            </button>
            <input ref={picker} hidden type="file" aria-label={t('Upload profile photograph')}
                accept="image/jpeg,image/png,image/webp" onChange={upload}/>
            <button type="button" className="identity-photo-label" disabled={Boolean(busy)}
                onClick={()=>picker.current.click()}>{label}</button>
        </div>
        <div className="identity-details">
            <h2>{profile.full_name||t('My Profile')}</h2>
            <p>{profile.candidate_code}</p>
            {profile.preferred_industry&&<p>{profile.preferred_industry}</p>}
            <p><MapPin size={15}/>{location||t('Location not provided')}</p>
        </div>
        <div className="identity-availability">
            <button type="button" role="switch" aria-checked={Boolean(available)} aria-label={t('Available for job')}
                disabled={Boolean(busy)} onClick={()=>available?warning.current.showModal():changeAvailability('Yes')}>
                <span>{t('Available for job')}<small>{t(available?'Visible in job searches':'Hidden from job searches')}</small></span>
                <i aria-hidden="true"/>
            </button>
            {profile.training_linked&&available&&<label><input type="checkbox" checked={profile.availability==='Available after training'}
                disabled={Boolean(busy)} onChange={event=>changeAvailability(event.target.checked?'Available after training':'Yes')}/>
                {t('Available after training')}</label>}
        </div>
        {error&&<div role="alert">{t(error)}</div>}
        <div className="cover-score"><div><span>{t('Profile completeness')}</span>
            <b>{new Intl.NumberFormat(intlLocale,{style:'percent'}).format(strength/100)}</b></div>
            <progress value={strength} max="100" aria-label={t('Profile completeness')}/>
        </div>
        <dialog ref={warning} className="availability-warning" aria-labelledby="visibility-title" aria-describedby="visibility-description">
            <div className="visibility-icon"><EyeOff size={24}/></div>
            <h2 id="visibility-title">{t('Hide your profile from job searches?')}</h2>
            <p id="visibility-description">{t('Employers won’t see your profile in job searches. Your existing applications and interviews will stay active. You can turn availability back on at any time.')}</p>
            <div>
                <WorkspaceAction icon={Check} onClick={()=>warning.current.close()}>{t('Keep me visible')}</WorkspaceAction>
                <WorkspaceAction variant="secondary" icon={EyeOff} onClick={()=>changeAvailability('No')}>{t('Hide my profile')}</WorkspaceAction>
            </div>
        </dialog>
    </section>;
}
