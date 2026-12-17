import React, {useEffect, useRef, useState} from 'react';
import axios from 'axios';
import {Save} from 'lucide-react';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import {WorkspaceAction, WorkspaceHeader} from '../../components/WorkspaceUI.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import './website-seo.css';

const endpoint = '/admin-api/website-seo';
const metadata = [
  {name: 'title', label: 'Meta title', hint: 'Enter the website title', limit: 200},
  {name: 'description', label: 'Meta description', hint: 'Summarize the website in a sentence or two', limit: 500, rows: 3},
  {name: 'keywords', label: 'Meta keywords', hint: 'Enter comma-separated keywords', limit: 500},
];
const snippets = [
  {name: 'head', label: 'Head scripts', hint: 'Paste HTML for immediately before </head>', limit: 20000},
  {name: 'body_start', label: 'Body start scripts', hint: 'Paste HTML for immediately after <body>', limit: 20000},
  {name: 'footer', label: 'Footer scripts', hint: 'Paste HTML for immediately before </body>', limit: 20000},
  {name: 'css', label: 'Custom CSS', hint: 'Paste CSS rules without style tags', limit: 50000},
];

export default function WebsiteSeo() {
  const {t} = useTranslation();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    axios.get(endpoint, {signal: controller.signal})
      .then(({data}) => setData(data))
      .catch(error => {
        if (!controller.signal.aborted) {
          setLoadError(error.response?.status === 403
            ? 'Your account cannot manage SEO settings.'
            : 'Could not load SEO settings.');
        }
      });
    return () => controller.abort();
  }, [attempt]);

  return <>
    <WorkspaceHeader title={t('SEO settings')} description={t('Manage metadata, site scripts, and crawler files.')} />
    {loadError && <div className="data-card seo-card">
      <p role="alert">{t(loadError)}</p>
      <WorkspaceAction variant="secondary" onClick={() => {
        setLoadError('');
        setAttempt(value => value + 1);
      }}>{t('Retry')}</WorkspaceAction>
    </div>}
    {!data && !loadError && <LoadingSkeleton label={t('Loading settings')} />}
    {data && <div className="seo-layout">
      <WebsiteForm initial={data.settings} />
      <div className="seo-file-grid">
        <CrawlerForm name="robots.txt" hint="Enter crawler access rules" initial={data.files['robots.txt']} />
        <CrawlerForm name="llms.txt" hint="Enter a Markdown site summary and links for AI tools" initial={data.files['llms.txt']} />
      </div>
    </div>}
  </>;
}

function WebsiteForm({initial}) {
  const {t} = useTranslation();
  const [settings, setSettings] = useState(initial);
  const [resetFavicon, setResetFavicon] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState({});
  const favicon = useRef(null);

  async function save(event) {
    event.preventDefault();
    const payload = new FormData(event.currentTarget);
    payload.set('reset_favicon', resetFavicon ? '1' : '0');
    if (!favicon.current.files.length) payload.delete('favicon');

    setSaving(true);
    setResult({});
    try {
      const {data} = await axios.post(endpoint, payload);
      setSettings(data.settings);
      favicon.current.value = '';
      setResetFavicon(false);
      setResult({notice: 'SEO settings saved.'});
    } catch (error) {
      setResult({failed: true, errors: error.response?.data?.errors, message: error.response?.data?.message});
    } finally {
      setSaving(false);
    }
  }

  function renderField(field, code = false) {
    const {name, label, hint, limit, rows} = field;
    const Control = code || rows ? 'textarea' : 'input';
    const error = result.errors?.[name]?.[0];
    return <label key={name} className={'field-label' + (code ? ' seo-code' : '')}>
      {t(label)}
      <Control name={name} value={settings[name] ?? ''} maxLength={limit} rows={code ? 5 : rows}
        placeholder={t(hint)} spellCheck={code ? false : undefined}
        aria-invalid={Boolean(error)} aria-describedby={error ? `seo-${name}-error` : undefined}
        onChange={event => setSettings({...settings, [name]: event.target.value})} />
      {error && <span className="field-error" id={`seo-${name}-error`}>{error}</span>}
    </label>;
  }

  return <form className="data-card seo-card" onSubmit={save}>
    <fieldset disabled={saving}>
      <legend>{t('Metadata and favicon')}</legend>
      <div className="seo-grid">
        <div className="seo-fields">{metadata.map(field => renderField(field))}</div>
        <div className="seo-fields">
          <label className="field-label">
            {t('Favicon')}
            <img className="seo-favicon" src={settings.favicon_url} alt={t('Current favicon')} />
            <input type="file" name="favicon" accept="image/png,.png" ref={favicon}
              aria-describedby="seo-favicon-help" aria-invalid={Boolean(result.errors?.favicon)}
              onChange={() => setResetFavicon(false)} />
            <small id="seo-favicon-help">{t('Upload a square PNG up to 128 KB.')}</small>
            {result.errors?.favicon && <span className="field-error">{result.errors.favicon[0]}</span>}
          </label>
          {settings.has_custom_favicon && <label className="seo-reset">
            <input type="checkbox" checked={resetFavicon} onChange={event => {
              setResetFavicon(event.target.checked);
              if (event.target.checked) favicon.current.value = '';
            }} />
            {t('Restore the default favicon')}
          </label>}
        </div>
      </div>
    </fieldset>
    <fieldset disabled={saving}>
      <legend>{t('Public website code')}</legend>
      <p>{t('This code runs on the homepage, job pages, and How it works. Paste code from sources you trust.')}</p>
      <div className="seo-grid">{snippets.map(field => renderField(field, true))}</div>
    </fieldset>
    <SaveFooter saving={saving} result={result} label="Save SEO settings" />
  </form>;
}

function CrawlerForm({name, hint, initial}) {
  const {t} = useTranslation();
  const [contents, setContents] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState({});

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setResult({});
    try {
      const {data} = await axios.put(`${endpoint}/${name}`, {contents});
      setContents(data.contents);
      setResult({notice: '{file} saved.'});
    } catch (error) {
      setResult({failed: true, errors: error.response?.data?.errors, message: error.response?.data?.message});
    } finally {
      setSaving(false);
    }
  }

  return <form className="data-card seo-card" onSubmit={save}>
    <fieldset disabled={saving}>
      <legend>{name}</legend>
      <label className="field-label seo-code">
        {t('File contents')}
        <textarea rows={7} maxLength={100000} value={contents} placeholder={t(hint)} spellCheck={false}
          aria-invalid={Boolean(result.errors?.contents)} onChange={event => setContents(event.target.value)} />
      </label>
    </fieldset>
    <SaveFooter saving={saving} result={result} label="Save {file}" file={name} />
  </form>;
}

function SaveFooter({saving, result, label, file}) {
  const {t} = useTranslation();
  const failure = result.errors
    ? result.errors.contents?.[0] || t('Check the highlighted fields and try again.')
    : result.message || t('Could not save settings.');
  return <div className="seo-actions">
    <WorkspaceAction type="submit" icon={Save} disabled={saving}>
      {saving ? t('Saving…') : t(label, {file})}
    </WorkspaceAction>
    {result.notice && <p role="status">{t(result.notice, {file})}</p>}
    {result.failed && <p className="field-error" role="alert">{failure}</p>}
  </div>;
}
