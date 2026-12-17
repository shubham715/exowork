import {useTranslation} from '../../../i18n/LocaleProvider.jsx';
import {publicAuthError} from '../publicAuthError.js';
import AuthAccountPrompt from './AuthAccountPrompt.jsx';
import AuthSettingsStatus from './AuthSettingsStatus.jsx';
import AccountCodeForm from './AccountCodeForm.jsx';
import {useValidationFocus} from '../useValidationFocus.js';
import PhoneVerification, {WhatsAppIcon} from './PhoneVerification.jsx';
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail, UsersRound } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { validateLogin } from "../validation.js";
import { candidateJobDestination, carryCandidateJobDestination } from '../candidateJobDestination.mjs';
import axios from "axios";

const INITIAL_VALUES = { identifier: "", password: "", remember: true };

export default function LoginForm({ roles, admin = false, backend = false, onChangeRole }) {
  const {t} = useTranslation();
  const navigate = useNavigate();
  const {state} = useLocation();
  const [searchParams] = useSearchParams();
  const destination = data => {
    if (!data.destination?.startsWith('/candidate/')) return data.destination;
    const next = candidateJobDestination(searchParams);
    return next || (searchParams.get('next') === '/candidate/opportunities' ? '/candidate/opportunities' : data.destination);
  };
  const [authSettings,setAuthSettings]=useState(null),[settingsError,setSettingsError]=useState('');
  const [method, setMethod] = useState(() => ['email', 'password'].includes(searchParams.get('method')) ? searchParams.get('method') : 'whatsapp');
  const activeMethod = method === 'whatsapp' && authSettings?.login_enabled === false ? 'email' : method;
  const loadSettings=()=>{setSettingsError('');axios.get('/auth/settings', {timeout: 8000}).then(({data})=>setAuthSettings(data)).catch(()=>setSettingsError('Could not load login options. Check your connection and retry.'))};
  useEffect(()=>{if(!admin)loadSettings()},[admin]);
  const identifierRef = useRef(null);
  const [roleId, setRoleId] = useState(roles[0].id);
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const validationRef = useValidationFocus(errors);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const role = useMemo(() => roles.find((item) => item.id === roleId) ?? roles[0], [roleId, roles]);

  useEffect(() => {
    identifierRef.current?.focus();
  }, [roleId, activeMethod]);

  const updateValue = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = validateLogin(values);
    if (backend && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.identifier.trim())) {
      nextErrors.identifier = 'Enter a valid email address.';
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);

    try {
      const fresh = await axios.get('/auth/csrf-token');
      const currentMeta=document.querySelector('meta[name="csrf-token"]');
      if(currentMeta)currentMeta.content=fresh.data.csrf_token;
      const response = await axios.post('/auth/login', { ...values, role: role.id }, {
        headers: { 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content },
      });
      const csrfMeta = document.querySelector('meta[name="csrf-token"]');
      if (csrfMeta && response.data.csrf_token) csrfMeta.content = response.data.csrf_token;
      navigate(destination(response.data));
    } catch (error) {
      const message = publicAuthError(error, 'Sign in failed. Please try again.');
      setErrors({ identifier: !admin && message === 'Invalid credentials.' ? 'Check your email or mobile number and password.' : message });
    } finally {
      setSubmitting(false);
    }
  };

  const finishVerification = data => {
    const meta = document.querySelector('meta[name="csrf-token"]');
    if (meta && data.csrf_token) meta.content = data.csrf_token;
    if (data.verification_token) {
      const path = role.id === 'candidate' ? carryCandidateJobDestination(data.registration_url, searchParams) : data.registration_url;
      navigate(path, {state:{registrationProof:data}});
      return;
    }
    navigate(destination(data));
  };
  const forgotUrl = carryCandidateJobDestination(`/forgot-password/${role.id}`, searchParams);
  const changeMethod = next => {
    setMethod(next);
    setErrors({});
    setShowPassword(false);
    setValues(current => ({...current, password: ''}));
  };
  const passwordForm = (
    <form ref={validationRef} className={admin ? 'login-form' : undefined} onSubmit={submit} noValidate>
      {!backend && <>{admin && <Link className="login-back" to="/">
        <ArrowLeft />{t(" Back to home")}</Link>
      }
      {admin && <span className="section-kicker">{t("ADMIN PORTAL")}</span>}
      {admin ? <h2 className="admin-h2">{t('Admin sign in')}</h2> :
        <div className="auth-step-heading"><span className="auth-step-icon"><KeyRound aria-hidden="true" /></span><h2>{t('Log in with password')}</h2></div>}
      {admin ? <p>{t('Use your authorized EXOWORK operations account.')}</p> :
        state?.passwordChanged && <div className="auth-result" role="status">
          <span className="auth-result-icon"><CheckCircle2 aria-hidden="true" /></span>
          <div><strong>{t('Password changed')}</strong><p>{t('Log in with your new password.')}</p></div>
        </div>}

      {admin && (
        <div className="admin-access-note">
          <LockKeyhole />
          <span>{t("This page is restricted to authorized EXOWORK staff.")}</span>
        </div>
      )}

      </>}
      <label htmlFor="login-identifier">
        {admin ? t(role.identifierLabel) : t(role.id === 'employer' ? 'Work email or mobile number' : 'Email or mobile number')}
        <input
          ref={identifierRef}
          id="login-identifier"
          name="identifier"
          type={backend ? "email" : "text"}
          autoComplete="username"
          value={values.identifier}
          placeholder={admin ? role.identifierPlaceholder : t('Registered email or mobile number')}
          aria-invalid={Boolean(errors.identifier)}
          aria-describedby={errors.identifier ? "identifier-error" : undefined}
          onChange={(event) => updateValue("identifier", event.target.value)}
        />
        {errors.identifier && <small role="alert" id="identifier-error" className="auth-notice error">{t(errors.identifier)}</small>}
      </label>

      <label htmlFor="login-password">{t("Password")}<div className={`password ${errors.password ? "invalid" : ""}`}>
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={values.password}
            placeholder={t("Enter your password")}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : undefined}
            onChange={(event) => updateValue("password", event.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? t("Hide password") : t("Show password")}
          >
            {showPassword ? <EyeOff /> : <Eye />}
          </button>
        </div>
        {errors.password && <small id="password-error" className="field-error">{t(errors.password)}</small>}
      </label>

      <div className="login-help">
        <label>
          <input
            type="checkbox"
            checked={values.remember}
            onChange={(event) => updateValue("remember", event.target.checked)}
          />{t("Remember me")}</label>
        {!admin && <Link className="text-link" to={forgotUrl}>{t('Forgot password?')}</Link>}
      </div>

      <button className="btn primary block" type="submit" disabled={submitting}>
        {submitting ? t('Signing in…') : backend ? t('Sign in') : admin ? t('Sign in to {role}', {role: t(role.label)}) : t('Log in')}
        {!submitting && <ArrowRight />}
      </button>
    </form>
  );

  if (admin) return passwordForm;

  return <div className="login-form public-login-method">
    {activeMethod === 'password' ? passwordForm : activeMethod === 'email' ? <>
      <div className="auth-step-heading"><span className="auth-step-icon"><Mail aria-hidden="true" /></span><h2>{t('Log in with email')}</h2></div>
      <AccountCodeForm role={role.id} purpose="login" channel="email" onVerified={finishVerification} />
    </> : authSettings ? <PhoneVerification role={role.id} purpose="login" onVerified={finishVerification} /> :
      <AuthSettingsStatus mode="sign-in" error={settingsError ? t(settingsError) : ''} onRetry={loadSettings} />}
    {activeMethod === 'whatsapp' && <>
      <div className="login-divider"><span>{t('OR')}</span></div>
      <button type="button" className="btn ghost block auth-email-option" onClick={() => changeMethod('email')}>
        <Mail size={18} aria-hidden="true" />{t('Log in with email')}
      </button>
    </>}
    {activeMethod !== 'whatsapp' && <div className="auth-alternative-links">
      {activeMethod === 'email' ? <button type="button" onClick={() => changeMethod('password')}><KeyRound aria-hidden="true" />{t('Log in with password')}</button> :
        <button type="button" disabled={submitting} onClick={() => changeMethod('email')}><Mail aria-hidden="true" />{t('Log in with an email code')}</button>}
      {activeMethod === 'email' && authSettings?.login_enabled !== false && <button type="button" onClick={() => changeMethod('whatsapp')}>
        <WhatsAppIcon />{t('Log in with WhatsApp')}
      </button>}
    </div>}
    <AuthAccountPrompt role={role.id} />
    <button type="button" className="auth-change-role" onClick={onChangeRole}><UsersRound size={16} aria-hidden="true" />{t('Change account type')}</button>
  </div>;
}
