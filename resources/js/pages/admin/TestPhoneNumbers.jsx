import React, {useEffect, useState} from 'react';
import {Save, Phone} from 'lucide-react';
import axios from 'axios';
import {PageHead} from '../../components/UI.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import {WhatsAppIcon, authHeaders} from '../../features/auth/components/PhoneVerification.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import './settings.css';

function errorMessage(error, fallback) {
    const response = error.response?.data;
    return Object.values(response?.errors ?? {}).flat()[0] || response?.message || fallback;
}

export default function TestPhoneNumbers() {
    const {t} = useTranslation();
    const [data, setData] = useState(null);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [conflict, setConflict] = useState(null);
    const [accountIndex, setAccountIndex] = useState(0);
    const [replacement, setReplacement] = useState('');
    const [password, setPassword] = useState('');

    useEffect(() => {
        axios.get('/admin-api/authentication').then(response => loadSettings(response.data))
            .catch(failure => setError(errorMessage(failure, 'Unable to load settings.')));
    }, []);

    const phones = [0, 1, 2].map(index => data?.test_phone_numbers?.[index] ?? '');
    const [delivery, setDelivery] = useState([false, false, false]);
    const [lookup, setLookup] = useState('');
    const loadSettings = saved => {
        setData(saved);
        setDelivery([0, 1, 2].map(index => saved.test_phone_whatsapp_numbers.includes(saved.test_phone_numbers[index])));
    };
    useEffect(() => {
        if (!/^[6-9][0-9]{9}$/.test(lookup)) return;
        const controller = new AbortController();
        axios.post('/admin-api/test-phone-account/check', {phone: lookup}, {headers: authHeaders(), signal: controller.signal})
            .then(({data}) => {
                if (!controller.signal.aborted && data.used) {
                    setConflict(data);
                    setError('This number is already linked to an account.');
                }
            }).catch(() => {
                if (!controller.signal.aborted) setError('Could not check this number. Save to try again.');
            });
        return () => controller.abort();
    }, [lookup]);
    const clearConflict = () => {
        setLookup('');
        setConflict(null);
        setAccountIndex(0);
        setReplacement('');
        setPassword('');
    };
    const save = async event => {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        clearConflict();
        try {
            const {data: saved} = await axios.put('/admin-api/authentication', {
                test_phone_numbers: phones.filter(Boolean),
                test_phone_whatsapp_numbers: phones.filter((phone, index) => phone && delivery[index]),
            }, {headers: authHeaders()});
            setData(saved);
            setMessage('Test phone numbers saved.');
        } catch (failure) {
            const response = failure.response?.data;
            if (response?.code === 'TEST_PHONE_IN_USE') setConflict(response);
            setError(errorMessage(failure, 'Could not save settings.'));
        } finally {
            setBusy(false);
        }
    };
    const changeAccountPhone = async event => {
        event.preventDefault();
        const {type, id} = conflict.accounts[accountIndex];
        setBusy(true);
        setError('');
        try {
            await axios.patch('/admin-api/test-phone-account', {
                type, id, phone: conflict.phone, replacement_phone: replacement, current_password: password,
            }, {headers: authHeaders()});
            clearConflict();
            setMessage('Existing account updated. Save test numbers to use the freed number.');
        } catch (failure) {
            setError(errorMessage(failure, 'Could not change the account number.'));
        } finally {
            setPassword('');
            setBusy(false);
        }
    };

    return <>
        <PageHead title={t('Test phone numbers')}/>
        {error && <p role="alert">{t(error)}</p>}
        {message && <p role="status">{t(message)}</p>}
        {data ? <section className="data-card auth-settings test-phone-card">
            <form onSubmit={save}>
                <fieldset className="auth-test-phone-settings" disabled={busy}>
                    <legend>{t('Registration and login')}</legend>
                    <p>{t('Use up to three numbers for repeat registration, login and password reset. Only use dedicated test accounts.')}</p>
                    <div className="auth-test-phone-fields test-phone-slots">
                        {phones.map((phone, index) => <div key={index}><label>
                            {t('Test number {number}', {number: index + 1})}
                            <input type="tel" inputMode="numeric" autoComplete="off" maxLength={10} value={phone}
                                onChange={event => {
                                    const value = event.target.value.replace(/\D/g, '');
                                    clearConflict();
                                    setError('');
                                    setMessage('');
                                    setLookup(value);
                                    setData({...data, test_phone_numbers: phones.map((item, position) => index === position ? value : item)});
                                }}/>
                        </label>
                        <label className="auth-setting-toggle">
                            <input type="checkbox" checked={delivery[index]}
                                aria-label={t('Send test code on WhatsApp for number {number}', {number: index + 1})}
                                onChange={event => {
                                    setMessage('');
                                    setDelivery(delivery.map((enabled, i) => index === i ? event.target.checked : enabled));
                                }}/>
                            <WhatsAppIcon/>
                            <span><b>{t('Send test code on WhatsApp')}</b>
                                <small>{delivery[index] ? t('Use the fresh code sent on WhatsApp.') : t('Default OTP is 123456. No WhatsApp message will be sent.')}</small>
                            </span>
                        </label>
                        </div>)}
                    </div>
                    <button className="btn primary" type="submit"><Save size={16}/>{t(busy ? 'Saving…' : 'Save test numbers')}</button>
                </fieldset>
            </form>
            {!!conflict?.accounts?.length && <form onSubmit={changeAccountPhone}>
                <fieldset className="auth-test-phone-settings" disabled={busy}>
                    <legend>{t('Change the existing account number')}</legend>
                    <p>{t('The existing account uses {phone}. Its owner will receive login codes on the replacement number.', {phone: conflict.phone})}</p>
                    <label>{t('Existing account')}
                        <select value={accountIndex} onChange={event => setAccountIndex(Number(event.target.value))}>
                            {conflict.accounts.map((account, index) => <option key={`${account.type}:${account.id}`} value={index}>{account.name}</option>)}
                        </select>
                    </label>
                    <div className="auth-test-phone-fields">
                        <label>{t('Replacement mobile number')}
                            <input type="tel" inputMode="numeric" autoComplete="off" required pattern="[6-9][0-9]{9}" maxLength={10}
                                value={replacement} onChange={event => setReplacement(event.target.value.replace(/\D/g, ''))}/>
                        </label>
                        <label>{t('Your admin password')}
                            <input type="password" autoComplete="current-password" required value={password}
                                onChange={event => setPassword(event.target.value)}/>
                        </label>
                    </div>
                    <button className="btn primary" type="submit"><Phone size={16}/>{t('Change account number')}</button>
                </fieldset>
            </form>}
        </section> : !error && <LoadingSkeleton label={t('Loading settings')}/>}
    </>;
}
