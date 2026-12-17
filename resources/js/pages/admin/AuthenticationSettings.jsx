import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import axios from 'axios';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import {WhatsAppIcon, authHeaders} from '../../features/auth/components/PhoneVerification.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';

const accessSettings = [
    ['login_enabled', 'WhatsApp login', 'Send a WhatsApp code with password login as an alternative. Disable to show mobile and password directly.'],
    ['registration_enabled', 'WhatsApp verification for registration', 'Verify the number before opening account details. Disable to use the existing registration flow.'],
];

export default function AuthenticationSettings() {
    const {t} = useTranslation();
    const [data, setData] = useState(null);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    const load = () => axios.get('/admin-api/authentication')
        .then(({data}) => setData(data))
        .catch(() => setMessage('Unable to load settings.'));

    useEffect(() => {load()}, []);

    if (!data) return <div role="status">{message ? <>
        <p role="alert">{t(message)}</p><button onClick={load}>{t('Retry')}</button>
    </> : <LoadingSkeleton label={t('Loading settings')}/>}</div>;

    const set = (key, value) => setData(current => ({...current, [key]: value}));
    const testPhones = [0, 1, 2].map(index => data.test_phone_numbers?.[index] ?? '');

    const save = async () => {
        setBusy(true);
        setMessage('');
        const payload = {login_enabled: data.login_enabled, registration_enabled: data.registration_enabled};
        if (data.test_phone_available) {
            payload.test_phone_numbers = testPhones.filter(Boolean);
            payload.test_phone_send_whatsapp = data.test_phone_send_whatsapp;
        }
        try {
            const response = await axios.put('/admin-api/authentication', payload, {headers: authHeaders()});
            setData(response.data);
            setMessage('Authentication settings saved.');
        } catch (error) {
            const validationError = Object.values(error.response?.data?.errors ?? {}).flat()[0];
            setMessage(validationError || error.response?.data?.message || 'Could not save settings.');
        } finally {
            setBusy(false);
        }
    };

    return <section className="data-card auth-settings">
        <h3>{t('Login & registration')}</h3>
        <p>{t('Manage access for candidates, employers and training centers.')}</p>
        {accessSettings.map(([key, label, description]) =>
            <label className={`auth-setting-toggle ${key}`} key={key}>
                <input type="checkbox" checked={data[key]} onChange={event => set(key, event.target.checked)}/>
                <WhatsAppIcon/><span><b>{t(label)}</b><small>{t(description)}</small></span>
            </label>
        )}
        <div className="auth-template-location">
            <WhatsAppIcon/>
            <div>
                <b>{t('OTP message template')}</b>
                <p>{t('Manage the verification message and provider template ID.')}{' '}
                    <Link to="?tab=whatsapp-templates">{t('WhatsApp templates')}</Link>
                </p>
            </div>
        </div>
        {data.test_phone_available && <fieldset className="auth-test-phone-settings" disabled={busy}>
            <legend>{t('Test phone numbers')}</legend>
            <p>{t('Add up to three 10-digit numbers for local registration and login tests. Each uses code 123456.')}</p>
            <div className="auth-test-phone-fields">
                {testPhones.map((phone, index) => <label key={index}>
                    {t('Test number {number}', {number: index + 1})}
                    <input type="tel" inputMode="numeric" autoComplete="off" maxLength={10} value={phone}
                        onChange={event => set('test_phone_numbers', testPhones.map((value, position) =>
                            index === position ? event.target.value.replace(/\D/g, '') : value
                        ))}/>
                </label>)}
            </div>
            <label className="auth-setting-toggle">
                <input type="checkbox" checked={data.test_phone_send_whatsapp}
                    onChange={event => set('test_phone_send_whatsapp', event.target.checked)}/>
                <WhatsAppIcon/>
                <span><b>{t('Send test code on WhatsApp')}</b>
                    <small>{t('When enabled, Exowork sends 123456 to the test number through the configured WhatsApp provider.')}</small>
                </span>
            </label>
        </fieldset>}
        {message && <p role="status">{t(message)}</p>}
        <button className="btn primary" disabled={busy} onClick={save}>
            {busy ? t('Saving…') : t('Save authentication settings')}
        </button>
    </section>;
}
