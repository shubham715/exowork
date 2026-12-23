import React, {useRef, useState} from 'react';
import axios from 'axios';
import {Building2, Camera, CircleCheck, CircleAlert, Clock3, Download, MapPin, Pencil, Plus, Save, ShieldCheck, Upload, UserRound, X} from 'lucide-react';
import {Modal, PageHead, Status} from '../../components/UI.jsx';
import {WorkspaceAction as Action} from '../../components/WorkspaceUI.jsx';
import ProfilePassword from '../../components/ProfilePassword.jsx';
import Avatar from '../../components/CandidateIdentity.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {csrf, labels, optionalEmployerFields, profileSteps} from './EmployerRegistration.jsx';
import './company-overview.css';

const company = {id:'company', title:'Company', icon:Building2, keys:profileSteps[0][1]};
const contact = {id:'contact', title:'Primary contact', icon:UserRound, keys:profileSteps[2][1], extra:['email','phone']};
const address = {id:'address', title:'Office address', icon:MapPin, keys:['state','district','pincode','address']};
const verification = {id:'verification', title:'Verification', icon:ShieldCheck, keys:['gstin','document']};
const profileSections = [company, contact, address, verification];
const onboardingSections = [verification, company, address, contact];

function ReviewNotice({employer, startEdit, uploading}) {
    const {t} = useTranslation();
    const approved = employer.status === 'verified';
    const rejected = employer.status === 'rejected';
    const incomplete = [company,address].find(group => group.keys.some(key =>
        !optionalEmployerFields.has(key) && !String(employer[key] ?? '').trim()));
    const Icon = rejected || incomplete ? CircleAlert : approved ? CircleCheck : Clock3;
    const tone = rejected ? 'rejected' : incomplete ? 'incomplete' : approved ? 'approved' : 'pending';
    return <section className="company-next" data-tone={tone}>
        <Icon size={22} aria-hidden="true"/>
        <div>
            <strong>{rejected ? t('Changes requested') : incomplete ? t('Profile incomplete') :
                approved ? t('Your company can publish jobs.') : t('You can save drafts while you wait for approval.')}</strong>
            {employer.review_remarks && <p>{t('Review remarks: ')}{employer.review_remarks}</p>}
            {incomplete ? <p>{incomplete === company ? t('Fill in the missing company details.') : t('Complete your office address.')}</p> :
                rejected && <p>{t('Edit the relevant section below and save your changes for review.')}</p>}
        </div>
        {incomplete ? <Action disabled={uploading} icon={Pencil} onClick={()=>startEdit(incomplete)}>{t('Complete profile')}</Action> :
            !rejected && <Action icon={Plus} to="/employer/jobs/new">{approved ? t('Post a new job') : t('Create job draft')}</Action>}
    </section>;
}

function Detail({value}) {
    const {t} = useTranslation();
    const [expanded, setExpanded] = useState(false);
    if (!value) return <span>{t('Not provided')}</span>;
    if (value.length <= 160 && !/\n.*\n.*\n/.test(value)) return value;
    return <>
        <div className={expanded ? '' : 'company-excerpt'}>{value}</div>
        <button type="button" className="text-link" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
            {expanded ? t('Show less') : t('Read more')}
        </button>
    </>;
}

export default function CompanyOverview({employer, onboarding, edit, section, busy, saved, error, save, masterError, onPhoto, children}) {
    const {t} = useTranslation();
    const picker = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [notice, setNotice] = useState('');
    const [photoError, setPhotoError] = useState('');
    const sections = onboarding ? onboardingSections : profileSections;
    const startEdit = group => {
        setNotice('');
        setPhotoError('');
        edit(group);
    };
    const photoLabel = uploading ? t('Saving photo...') : employer.photo_url ? t('Change photo') : t('Add photo');
    const upload = async event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || uploading) return;
        setNotice('');
        setPhotoError('');
        if (!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size > 3072*1024) {
            setPhotoError('Choose a JPG, PNG or WebP image up to 3 MB.');
            return;
        }
        const body = new FormData();
        body.append('photo',file);
        setUploading(true);
        try {
            const {data} = await axios.post('/employer-api/profile/photo', body, {headers:csrf()});
            onPhoto(data.employer);
            setNotice('Profile photo updated.');
        } catch (e) {
            setPhotoError(e.response?.status === 422 ? 'Choose a JPG, PNG or WebP image up to 3 MB.' : 'Could not upload your photo. Please try again.');
        } finally {
            setUploading(false);
        }
    };
    const verified = employer.status === 'verified';
    return <div className="employer-live company-overview">
        <PageHead title={onboarding ? t('Company verification') : t('Company profile')}>
            {onboarding ? <Action variant="secondary" icon={Building2} to="/employer/company">{t('Company profile')}</Action> : <ProfilePassword modal/>}
        </PageHead>
        <section className="company-cover">
            <div className="company-picture">
                <button type="button" disabled={uploading} aria-label={photoLabel} onClick={()=>picker.current.click()}>
                    <Avatar src={employer.photo_url}>{employer.initials || employer.name?.[0]}</Avatar>
                    <span><Camera size={16}/></span>
                </button>
                <button type="button" disabled={uploading} onClick={()=>picker.current.click()}>{photoLabel}</button>
                <input hidden ref={picker} type="file" accept="image/jpeg,image/png,image/webp" aria-label={t('Upload profile photograph')} onChange={upload}/>
            </div>
            <div>
                <h2>{employer.name}</h2>
                <p>{[employer.code,employer.industry].filter(Boolean).join(' · ')}</p>
                <p><MapPin size={15}/>{[employer.district,employer.state].filter(Boolean).join(', ') || t('Location not provided')}</p>
            </div>
            <Status tone={employer.status}>{verified ? 'Verified' : employer.status === 'rejected' ? 'Review required' : 'Pending verification'}</Status>
        </section>
        {onboarding && <ReviewNotice {...{employer,startEdit,uploading}}/>}
        {(photoError || (!section && error)) && <p role="alert" className="employer-error">{t(photoError || error)}</p>}
        {(notice || saved) && <p role="status" className="employer-success">{saved ? t('Company details saved.') : t(notice)}</p>}
        <div className="company-cards">
            {sections.map(group=>{
                const {title,icon:Icon,keys,extra=[]} = group;
                return <section className="panel" key={group.id} data-section={group.id}>
                <header>
                    <h3><Icon size={19}/>{t(title)}</h3>
                    <Action icon={Pencil} variant="secondary" disabled={uploading} aria-label={t('Edit {section}',{section:t(title)})}
                        onClick={()=>startEdit(group)}>{t('Edit')}</Action>
                </header>
                <dl>
                    {[...keys,...extra].map(key=><div key={key} className={['address','description','document'].includes(key)?'full':''}>
                        <dt>{t(labels[key])}</dt>
                        <dd>{key !== 'document' ? <Detail value={employer[key]}/> : employer.document_url ?
                            <a className="text-link" href={employer.document_url}><Download size={15}/>{employer.document_name || t('Download current document')}</a> :
                            <Action variant="secondary" icon={Upload} disabled={uploading} onClick={()=>startEdit(verification)}>{t('Upload document')}</Action>}
                        </dd>
                    </div>)}
                </dl>
                {!onboarding && group===verification && !verified && <p className="company-review">
                    {t('Save drafts while EXOWORK reviews your company documents. Publishing requires approval.')}
                    {employer.review_remarks && <strong>{t('Review remarks: ')}{employer.review_remarks}</strong>}
                </p>}
            </section>})}
        </div>
        <Modal open={!!section} className={'company-dialog company-dialog-'+section?.id}
            title={section && t('Edit {section}',{section:t(section.title)})} onClose={()=>edit(null)}
            sub={verified ? t('Changing company details requires a new review and moves published jobs to drafts.') : t('Saved changes go to EXOWORK for review.')}
            footer={<>
                <Action variant="secondary" icon={X} disabled={busy} onClick={()=>edit(null)}>{t('Cancel')}</Action>
                <Action icon={Save} type="submit" form="company-edit" disabled={busy}>{busy?t('Saving…'):t('Save changes')}</Action>
            </>}>
            <form id="company-edit" onSubmit={save}>
                {children}
                {(error || (masterError && [address,company].includes(section))) && <p role="alert" className="employer-error">{t(error || masterError)}</p>}
            </form>
        </Modal>
    </div>;
}
