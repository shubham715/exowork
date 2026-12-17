import React, {useEffect, useState} from 'react';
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
        axios.get('/admin-api/authentication').then(response => setData(response.data))
            .catch(failure => setError(errorMessage(failure, 'Unable to load settings.')));
    }, []);

    const phones = [0, 1, 2].map(index => data?.test_phone_numbers?.[index] ?? '');
    const clearConflict = () => {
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
                test_phone_send_whatsapp: data.test_phone_send_whatsapp,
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
                    <p>{t(data.test_phone_fixed_code
                        ? 'Add up to three 10-digit numbers for local registration and login tests. Each uses code 123456.'
                        : 'Add up to three 10-digit numbers for repeat registration and login tests. Live testing always sends a fresh WhatsApp code.')}</p>
                    <div className="auth-test-phone-fields">
                        {phones.map((phone, index) => <label key={index}>
                            {t('Test number {number}', {number: index + 1})}
                            <input type="tel" inputMode="numeric" autoComplete="off" maxLength={10} value={phone}
                                onChange={event => {
                                    const value = event.target.value.replace(/\D/g, '');
                                    clearConflict();
                                    setData({...data, test_phone_numbers: phones.map((item, position) => index === position ? value : item)});
                                }}/>
                        </label>)}
                    </div>
                    <label className="auth-setting-toggle">
                        <input type="checkbox" checked={!data.test_phone_fixed_code || data.test_phone_send_whatsapp}
                            disabled={!data.test_phone_fixed_code}
                            onChange={event => setData({...data, test_phone_send_whatsapp: event.target.checked})}/>
                        <WhatsAppIcon/>
                        <span><b>{t('Send test code on WhatsApp')}</b>
                            {data.test_phone_fixed_code && <small>{t('When enabled, Exowork sends 123456 to the test number through the configured WhatsApp provider.')}</small>}
                        </span>
                    </label>
                    <button className="btn primary" type="submit">{t(busy ? 'Saving…' : 'Save test numbers')}</button>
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
                    <button className="btn primary" type="submit">{t('Change account number')}</button>
                </fieldset>
            </form>}
        </section> : !error && <LoadingSkeleton label={t('Loading settings')}/>}
    </>;
}
