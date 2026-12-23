import CompanyOverview from './CompanyOverview.jsx';
import IndustryPicker from './IndustryPicker.jsx';
import ProfilePassword from '../../components/ProfilePassword.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import SelectOther from '../../components/SelectOther.jsx';
import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useLocation, useParams } from "react-router-dom";
import {
    BriefcaseBusiness, Eye, Send, CalendarDays, Copy, Pencil, CircleCheck, X,
    Plus,
    ShieldCheck,
    MapPin, GraduationCap, FileText, Wallet, Gift, ClipboardList, UsersRound, Banknote, SlidersHorizontal, ArrowRight, ChevronLeft, Layers3, Building2, Clock3, Laptop, Check,
} from "lucide-react";
import { PageHead, Panel, Status, Modal } from "../../components/UI.jsx";
import {
    profileEmpty,
    profileSteps,
    EmployerFields,
    useEmployerMasters,
    csrf,
} from "./EmployerRegistration.jsx";
import "./employer.css";
import HiringDashboard from './HiringDashboard.jsx';
import { WorkspaceAction } from '../../components/WorkspaceUI.jsx';
import PostedJobs from './PostedJobs.jsx';
import HiringLocationFields, { hiringLocationLabels } from './HiringLocationFields.jsx';
import { formatJobLocation } from '../../features/jobLocations.mjs';
import { HiringTable } from "./HiringWorkbench.jsx";

const jobEmpty = {
    title: "",
    department: "",
    job_type: "Full-Time",
    workplace_type: "On-site",
    state: "",
    district: "",
    location: "",
    hiring_locations: [],
    openings: 1,
    industry: "",
    description: "",
    responsibilities: "",
    skills: "",
    education: "",
    experience: "Fresher",
    salary_type: "Fixed",
    salary_min: "",
    salary_max: "",
    benefits: "",
    screening_questions: [],
    application_deadline: "",
    status: "draft",
};
const jobSteps = [
    [
        "Basic details",
        [
            "title",
            "department",
            "industry",
            "job_type",
            "workplace_type",
            "state",
            "district",
            "location",
            "hiring_locations",
            "openings",
        ],
    ],
    [
        "Role & skills",
        [
            "description",
            "responsibilities",
            "skills",
            "education",
            "experience",
        ],
    ],
    [
        "Compensation & benefits",
        ["salary_type", "salary_min", "salary_max", "benefits"],
    ],
    ["Hiring preferences", ["screening_questions", "application_deadline"]],
];
const jobSections = [
    [["Role and hiring demand", "Tell us who you need and how many people you are hiring.", ["title","department","industry","openings","job_type"]],["Workplace and location", "Set where your team will work.", ["workplace_type","state","district","location","hiring_locations"]]],
    [["Candidate eligibility", "Define the skills, education and experience needed for this role.", ["education","experience","skills"]],["Role description", "Explain the work clearly so candidates can decide whether it suits them.", ["description","responsibilities"]]],
    [["Salary", "Choose how the role is paid and enter the offered range in INR.", ["salary_type","salary_min","salary_max"]],["Benefits", "Select the benefits you actually offer.", ["benefits"]]],
    [["Screening and application window", "Add questions for candidates and the last date to apply.", ["screening_questions","application_deadline"]]],
];
const roleTemplates = [
    {title:'Machine operator',department:'Production',description:'Operate production equipment following documented safety and quality standards.',responsibilities:'Set up equipment; monitor production; report faults; maintain a clean and safe work area.',skills:'Machine operation, safety procedures, quality checks',education:'ITI / relevant technical qualification',experience:'Fresher or experienced'},
    {title:'Warehouse associate',department:'Operations',description:'Support receiving, storage, picking and dispatch of warehouse goods.',responsibilities:'Check incoming goods; pick and pack orders; maintain stock records; follow warehouse safety procedures.',skills:'Inventory handling, basic numeracy, teamwork',education:'10th pass or equivalent',experience:'Fresher or experienced'},
    {title:'Customer support executive',department:'Customer service',description:'Help customers resolve queries through the company’s approved support channels.',responsibilities:'Respond to queries; record customer interactions; escalate unresolved issues; follow service standards.',skills:'Communication, basic computer skills, problem solving',education:'12th pass or equivalent',experience:'Fresher or experienced'},
];
const stepIcons = [BriefcaseBusiness, UsersRound, Banknote, SlidersHorizontal];
const sectionIcons = {"Role and hiring demand": BriefcaseBusiness, "Workplace and location": MapPin, "Candidate eligibility": GraduationCap, "Role description": FileText, "Salary": Wallet, "Benefits": Gift, "Screening and application window": ClipboardList};
const jobLabels = {
    title: "Job title / designation",
    department: "Department",
    job_type: "Job type",
    workplace_type: "Workplace type",
    state: "State",
    district: "City / district",
    location: "Office address / location",
    hiring_locations: "Additional hiring locations",
    openings: "Number of openings",
    industry: "Industry / sector",
    description: "Job description",
    responsibilities: "Key responsibilities",
    skills: "Mandatory skills",
    education: "Educational qualification",
    experience: "Experience / fresher eligibility",
    salary_type: "Salary type",
    salary_min: "Minimum salary (INR)",
    salary_max: "Maximum salary (INR)",
    benefits: "Benefits",
    screening_questions: "Screening questions",
    application_deadline: "Application deadline",
};
const benefitChoices = [
    "Health Insurance",
    "Flexible Hours",
    "Work From Home Allowance",
    "PF",
    "ESIC",
    "Free food",
    "Free accommodation",
];
const optionalJobFields = ["benefits", "screening_questions", "salary_min", "salary_max", "hiring_locations"];
const editableHiringLocations = (locations = []) => (locations ?? []).map((place, id) => ({ ...place, id }));
const fail = (e) =>
    e.response?.data?.message ||
    "Could not load employer data. Please try again.";
export function useEmployerWorkspace() {
    const navigate = useNavigate(),
        { pathname } = useLocation(),
        requestVersion = useRef(0),
        [data, setData] = useState(null),
        [error, setError] = useState(""),
        [loading, setLoading] = useState(true);
    const load = useCallback((background = false) => {
        const version = ++requestVersion.current;
        if (!background) setLoading(true);
        setError("");
        axios
            .get("/employer-api/workspace")
            .then(({ data }) => {
                if (version === requestVersion.current) setData(data);
            })
            .catch((e) => {
                if (version !== requestVersion.current) return;
                if ([401, 403].includes(e.response?.status))
                    navigate("/login?role=employer", { replace: true });
                else setError(fail(e));
            })
            .finally(() => {
                if (version === requestVersion.current) setLoading(false);
            });
    }, [navigate]);
    useEffect(() => {
        load(true);
        const refresh = () => load(true);
        const onVisible = () => {
            if (document.visibilityState === "visible") refresh();
        };
        window.addEventListener("focus", refresh);
        window.addEventListener("employer-profile-updated", refresh);
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            ++requestVersion.current;
            window.removeEventListener("focus", refresh);
            window.removeEventListener("employer-profile-updated", refresh);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [load, pathname]);
    return { data, setData, error, setError, loading, load };
}
export default function EmployerWorkspace({ page = "dashboard" }) {
    const {t} = useTranslation();
    const state = useEmployerWorkspace();
    const route=useLocation(),params=useParams();
    if (state.loading) return <LoadingSkeleton label="Loading employer workspace…"/>;
    if (!state.data)
        return (
            <div role="alert">
                {state.error}
                <button className="btn ghost" onClick={state.load}>{t("Retry")}</button>
            </div>
        );
    const { data } = state;
    if (["company", "onboarding", "settings"].includes(page))
        return <CompanyProfile key={page} {...state} page={page} />;
    if (["jobs/new","jobs/edit"].includes(page)) {
        const jobId=params.id||route.state?.job?.id;
        const job=jobId?data.jobs.find(j=>String(j.id)===String(jobId)):null;
        if(jobId&&!job)return <div role="alert"><h2>{t("Job not found")}</h2><p>{t("This job is no longer available in your workspace.")}</p><Link to="/employer/jobs">{t("Back to jobs")}</Link></div>;
        return <JobEditor key={String(jobId||'new')+'-'+route.key} {...state} job={job}/>;
    }
    return (
        <div className="employer-live">
            {page !== "talent" && <PageHead
                kicker={t("EMPLOYER WORKSPACE")}
                title={
                    t(page === "dashboard"
                        ? t("Jobs and hiring")
                        : {
                              jobs: "Posted jobs",
                              talent: "Candidate pool",
                              interviews: "Interviews",
                              joining: "Selections & joining",
                              history: "Hiring history",
                          }[page] || t("Employer workspace"))
                }
                sub={page === "talent" ? t("Track candidates by job, from shortlist to joining.") : page === "jobs" ? t("Manage your vacancies, review hiring progress and invite eligible candidates.") : `${data.employer.name} · ${data.employer.code}`}
            >
                {page === "dashboard" ? <>
                    <WorkspaceAction variant="secondary" icon={Layers3} to="/employer/jobs/new" state={{openTemplates:true}}>{t("Use a role template")}</WorkspaceAction>
                    <WorkspaceAction icon={Plus} to="/employer/jobs/new">{t("Post a new job")}</WorkspaceAction>
                </> : page === "interviews" ? <Link className="btn primary" to="/employer/talent"><CalendarDays size={16}/>{t("Schedule interviews")}</Link> : <details className="employer-post-menu"><summary className="btn primary"><Plus />{t("Post a job ")}<span aria-hidden="true">⌄</span></summary><div><Link to="/employer/jobs/new"><b>{t("Start a new requirement")}</b><span>{t("Enter your role and hiring needs")}</span></Link><Link to="/employer/jobs/new" state={{openTemplates:true}}><b>{t("Use a role template")}</b><span>{t("Start with role details or reuse a saved job")}</span></Link></div></details>}
            </PageHead>}
            {state.error && (
                <p className="employer-error" role="alert">
                    {state.error}
                </p>
            )}
            {page === "dashboard" ? <HiringDashboard data={data}/> : <>
                <Verification employer={data.employer} />
                {page === "jobs" ? <PostedJobs {...state} /> : <HiringTable key={page} page={page} data={data} />}
            </>}
        </div>
    );
}
function Verification({ employer }) {
    const {t} = useTranslation();
    if (employer.status === "verified") return null;
    return (
        <div className="employer-verification">
            <ShieldCheck />
            <div>
                <b>
                    {employer.status === "verified"
                        ? "Company verified"
                        : employer.status === "rejected"
                          ? "Verification needs changes"
                          : "Pending company verification"}
                </b>
                <p>
                    {employer.status === "verified"
                        ? "Your company can publish job requirements."
                        : "Save drafts while EXOWORK reviews your company documents. Publishing requires approval."}
                </p>
                {employer.review_remarks && (
                    <p>{t("Review remarks: ")}{employer.review_remarks}</p>
                )}
            </div>
            <Status tone={employer.status}>{employer.status}</Status>
        </div>
    );
}
function CompanyProfile({ data, setData, error, setError, page }) {
    const {t} = useTranslation();
    const [form, setForm] = useState({
            ...profileEmpty,
            ...data.employer,
            document: null,
        }),
        [errors, setErrors] = useState({}),
        [busy, setBusy] = useState(false),
        [saved, setSaved] = useState(false);
    const [section, setSection] = useState(null);
    const { master, districts, masterError } = useEmployerMasters(form.state);
    const set = (key, value) => {
        setSaved(false);
        setForm((f) => ({
            ...f,
            [key]: value,
            ...(key === "state" ? { district: "" } : {}),
        }));
        setErrors((e) => ({ ...e, [key]: undefined }));
    };
    const save = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        setErrors({});
        const body = new FormData();
        const fields = page === "company" ? section.keys : Object.keys(profileEmpty);
        Object.keys(profileEmpty).forEach(k => body.append(k, (fields.includes(k) ? form : data.employer)[k] ?? ""));
        if (form.document) body.append("document", form.document);
        try {
            const result = await axios.post("/employer-api/profile", body, {
                headers: csrf(),
            });
            setData((d) => ({ ...d, employer: result.data.employer }));
            setSection(null);
            setSaved(true);
            setForm((f) => ({ ...f, ...result.data.employer, document: null }));
            window.dispatchEvent(new Event("employer-profile-updated"));
        } catch (e) {
            setErrors(e.response?.data?.errors || {});
            setError(fail(e));
        } finally {
            setBusy(false);
        }
    };
    if (page === "company") {
        const edit = next => {
            if (busy) return;
            setError("");
            setErrors({});
            setSaved(false);
            setForm({...profileEmpty, ...data.employer, document:null});
            setSection(next);
        };
        return <CompanyOverview employer={data.employer} {...{edit, section, busy, saved, error, save, masterError}}
            onPhoto={employer => {
                setSaved(false);
                setData(d => ({...d, employer}));
                window.dispatchEvent(new Event("employer-profile-updated"));
            }}>
            {section && <EmployerFields keys={section.keys} data={form} set={set} errors={errors}
                master={master} districts={districts} existingDocument={data.employer.document_name}/>}
        </CompanyOverview>;
    }
    return (
        <div className="employer-live">
            <PageHead
                kicker={t("EMPLOYER WORKSPACE")}
                title={
                    page === "onboarding"
                        ? "Company verification"
                        : page === "settings"
                          ? "Primary contact & account"
                          : t("Company profile")
                }
                sub="Saved company details. Profile changes require a new review and return published jobs to drafts."
            />
            <Verification employer={data.employer} />
            {page !== "onboarding" && <ProfilePassword />}
            {page === "settings" && (
                <Panel title={t("Account access")}>
                    <p>Work email: {data.employer.email}</p>
                    <p>Mobile: {data.employer.phone}</p>
                </Panel>
            )}
            <form className="employer-profile-form" onSubmit={save}>
                {(error || masterError) && (
                    <p role="alert" className="employer-error">
                        {error || masterError}
                    </p>
                )}
                {saved && (
                    <p role="status" className="employer-success">
                        Company details saved.
                    </p>
                )}
                {profileSteps.map(([title, keys]) => (
                    <Panel key={title} title={t(title)}>
                        <EmployerFields
                            keys={keys}
                            data={form}
                            set={set}
                            errors={errors}
                            master={master}
                            districts={districts}
                            existingDocument={data.employer.document_name}
                        />
                        {title === "Verification" &&
                            data.employer.document_url && (
                                <a
                                    className="text-link"
                                    href={data.employer.document_url}
                                >
                                    Download current document
                                </a>
                            )}
                    </Panel>
                ))}
                <button className="btn primary" disabled={busy}>
                    {busy ? t("Saving…") : "Save company details"}
                </button>
            </form>
        </div>
    );
}
function JobEditor({ data, setData, setError, job, onClose }) {
    const {t} = useTranslation();
    const route = useLocation();

    const template = !job ? route.state?.template : null;
    const nav = useNavigate(),
        [form, setForm] = useState({
            ...jobEmpty,
            industry: data.employer.industry,
            state: data.employer.state,
            district: data.employer.district,
            ...(template ? Object.fromEntries(Object.keys(jobEmpty).filter(k => !["status", "application_deadline"].includes(k)).map(k => [k, template[k] ?? jobEmpty[k]])) : {}),
            ...job,
            hiring_locations: editableHiringLocations((job ?? template)?.hiring_locations),
            screening_questions: Array.isArray(job?.screening_questions ?? template?.screening_questions) ? (job?.screening_questions ?? template?.screening_questions) : (job?.screening_questions || template?.screening_questions || "").split(/\r?\n/).filter(x=>x.trim()).map(question=>({question,required:false,type:"text"})),
        }),
        [step, setStep] = useState(0),
        [preview, setPreview] = useState(false),
        [templatesOpen, setTemplatesOpen] = useState(!!route.state?.openTemplates),
        [templateQuery, setTemplateQuery] = useState(""),
        [errors, setErrors] = useState({}),
        [message, setMessage] = useState(""),
        [busy, setBusy] = useState(false);
    const { master, districts, masterError } = useEmployerMasters(form.state);
    const set = (key, value) => {
        setForm((f) => ({
            ...f,
            [key]: value,
            ...(key === "state" ? { district: "" } : {}),
        }));
        setErrors((e) => Object.fromEntries(Object.entries(e).filter(([name]) => name !== key && !name.startsWith(`${key}.`))));
    };
    const save = async (status) => {
        setBusy(true);
        setMessage("");
        setErrors({});
        const payload = Object.fromEntries(
            Object.entries({ ...form, status, ...(job?{expected_updated_at:job.updated_at}:{}) }).map(([k, v]) => [
                k,
                v === "" ? null : v,
            ]),
        );
        payload.hiring_locations = form.hiring_locations
            .map(({ state, district, location }) => ({ state, district, location }))
            .filter(place => status !== "draft" || Object.values(place).some(value => value?.trim()));
        try {
            const response = job
                ? await axios.put(`/employer-api/jobs/${job.id}`, payload, {
                      headers: csrf(),
                  })
                : await axios.post("/employer-api/jobs", payload, {
                      headers: csrf(),
                  });
            setData(response.data);
            if (onClose) onClose();
            else nav("/employer/jobs");
        } catch (e) {
            const fields = e.response?.data?.errors || {};
            setErrors(fields);
            setMessage(fail(e));
            const key = Object.keys(fields)[0];
            const index = jobSteps.findIndex((x) => x[1].includes(key?.split(".")[0]));
            if (index >= 0) setStep(index);
            setPreview(false);
        } finally {
            setBusy(false);
        }
    };
    const validateStep = (index) => {
        const next = {};
        jobSteps[index][1].filter(k => !optionalJobFields.includes(k)).forEach(k => {
            if (!String(form[k] ?? "").trim()) next[k] = [`${jobLabels[k]} is required before publishing.`];
        });
        if (index === 0) form.hiring_locations.forEach((place, i) => {
            Object.entries(hiringLocationLabels).forEach(([key, label]) => {
                if (!place[key]?.trim()) next[`hiring_locations.${i}.${key}`] = [`${label} is required before publishing.`];
            });
        });
        if (index === 0 && (!Number.isInteger(Number(form.openings)) || Number(form.openings) < 1 || Number(form.openings) > 100000)) next.openings = ["Enter between 1 and 100,000 openings."];
        if (index === 2 && form.salary_min !== "" && form.salary_max !== "" && Number(form.salary_max) < Number(form.salary_min)) next.salary_max = ["Maximum salary must be at least the minimum salary."];
        const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
        if (index === 3) form.screening_questions.forEach((q,i)=>{ if(!q.question.trim()) next[`screening_questions.${i}.question`] = ["Enter a question or remove this row."]; });
        if (index === 3 && form.application_deadline && form.application_deadline < today) next.application_deadline = ["Choose today or a future deadline."];
        if (Object.keys(next).length) {
            setErrors(next); setMessage("Complete the highlighted fields to continue. You can still save a draft."); setStep(index); setPreview(false);
            requestAnimationFrame(() => document.getElementById(`job-${Object.keys(next)[0]}`)?.focus());
            return false;
        }
        setErrors({}); setMessage(""); return true;
    };
    const advance = () => { if (validateStep(step)) setStep(s => s + 1); };
    const review = () => { for(let i=0;i<jobSteps.length;i++) if(!validateStep(i)) return; setPreview(true); };
    const field = (key) => {
        if (key === "hiring_locations") {
            return <div className="field-label wide employer-hiring-locations" key={key}>
                {form.hiring_locations.map((place, index) => <HiringLocationFields
                    key={place.id} place={place} index={index} states={master.states} busy={busy} errors={errors}
                    onChange={(name, value) => set(key, form.hiring_locations.map(row => row.id === place.id
                        ? { ...row, [name]: value, ...(name === "state" ? { district: "" } : {}) }
                        : row))}
                    onRemove={() => set(key, form.hiring_locations.filter(row => row.id !== place.id))}
                />)}
                {errors[key] && <small className="employer-error" role="alert">{errors[key][0]}</small>}
                <button className="btn ghost" type="button" disabled={busy} onClick={() => set(key, [
                    ...form.hiring_locations,
                    { id: (form.hiring_locations.at(-1)?.id ?? -1) + 1, state: "", district: "", location: "" },
                ])}><Plus size={16} aria-hidden="true" />Add hiring location</button>
            </div>;
        }
        if (key === "screening_questions") {
            const update = (index, changes) => set(key, form[key].map((q,i)=>i===index?{...q,...changes}:q));
            return <div className="field-label wide screening-builder" key={key} id="job-screening_questions">
                <div className="screening-heading"><span>{t("Screening questions")}</span><small>{form[key].length} / 20</small></div>
                <p className="screening-hint">Choose what candidates should answer before applying.</p>
                <div className="screening-list">{form[key].map((q,i)=><fieldset key={i} disabled={busy} className="screening-question" aria-label={`Question ${i+1}`}>
                    <div className="screening-card-heading"><label htmlFor={`screening-${i}`}>Question {i+1}</label><button type="button" className="screening-remove" onClick={()=>set(key,form[key].filter((_,n)=>n!==i))} aria-label={`Remove question ${i+1}`} title="Remove question"><X size={16}/></button></div>
                    <input id={`screening-${i}`} value={q.question} maxLength={500} placeholder="e.g. Can you work rotational shifts?" onChange={e=>update(i,{question:e.target.value})} aria-invalid={!!errors[`screening_questions.${i}.question`]}/>
                    <div className="screening-controls"><select aria-label={`Answer type for question ${i+1}`} value={q.type} onChange={e=>update(i,{type:e.target.value})}><option value="text">{t("Short answer")}</option><option value="yes_no">{t("Yes / No")}</option><option value="number">{t("Number")}</option></select>
                    <label className="screening-required"><input type="checkbox" checked={q.required} onChange={e=>update(i,{required:e.target.checked})}/>{t("Required")}</label></div>
                    {Object.entries(errors).filter(([k])=>k.startsWith(`screening_questions.${i}.`)).map(([k,v])=><span className="employer-error" role="alert" key={k}>{v[0]}</span>)}
                </fieldset>)}</div>
                <button type="button" className="screening-add" disabled={busy || form[key].length>=20} onClick={()=>{const index=form[key].length;set(key,[...form[key],{question:"",type:"text",required:false}]);requestAnimationFrame(()=>document.getElementById(`screening-${index}`)?.focus());}}><Plus size={16}/>{t("Add question")}</button>
                {errors[key] && <span className="employer-error" role="alert">{errors[key][0]}</span>}
            </div>;
        }

        const options =
            key === "job_type"
                ? [
                      "Full-Time",
                      "Part-Time",
                      "Contract",
                      "Internship",
                      "Freelance",
                  ]
                : key === "workplace_type"
                  ? ["On-site", "Remote", "Hybrid"]
                  : key === "salary_type"
                    ? ["Fixed", "Hourly", "Incentive-based", "Negotiable"]
                    : key === "state"
                      ? master.states.map((x) => x.name)
                      : key === "district"
                        ? districts.map((x) => x.name)
                        : null;
        return (
            <div
                className={
                    "field-label " +
                    ([
                        "job_type",
                        "workplace_type",
                        "salary_type",
                        "description",
                        "responsibilities",
                        "skills",
                        "screening_questions",
                        "benefits",
                    ].includes(key)
                        ? "wide"
                        : "")
                }
                key={key}
            >
                <label htmlFor={key === "benefits" ? undefined : `job-${key}`}>{t(jobLabels[key])}{!optionalJobFields.includes(key) && <em className="employer-required"> *</em>}</label>
                {key === "benefits" ? (
                    <div className="employer-benefits">
                        {benefitChoices.map((b) => (
                            <label key={b}>
                                <input
                                    type="checkbox"
                                    disabled={busy}
                                    checked={(form.benefits || "")
                                        .split(/,\s*/)
                                        .includes(b)}
                                    onChange={(e) => {
                                        const values = (form.benefits || "")
                                            .split(/,\s*/)
                                            .filter(Boolean);
                                        set(
                                            "benefits",
                                            (e.target.checked
                                                ? [...values, b]
                                                : values.filter((x) => x !== b)
                                            ).join(", "),
                                        );
                                    }}
                                />
                                {b}
                            </label>
                        ))}
                    </div>
                ) : options && ["job_type", "workplace_type", "salary_type"].includes(key) ? (
                    <div className="employer-choice-group" role="group" aria-label={jobLabels[key]} id={`job-${key}`} tabIndex={-1}>{options.map(option=><button type="button" key={option} disabled={busy} aria-pressed={form[key]===option} className={form[key]===option?"selected":""} onClick={()=>set(key,option)}>{form[key]===option && <Check aria-hidden="true"/>}{option}</button>)}</div>
                ) : key === "industry" ? (
                    <IndustryPicker id="job-industry" disabled={busy} aria-invalid={!!errors[key]} options={master.industries}
                        value={form.industry || ""} onChange={event=>set(key,event.target.value)}/>
                ) : options ? (
                    <SelectOther allowOther={["state", "district"].includes(key)}
                        id={`job-${key}`}
                        disabled={busy || (key === "district" && !form.state)}
                        aria-invalid={!!errors[key]}
                        value={form[key] || ""}
                        onChange={(e) => set(key, e.target.value)}
                    >
                        <option value="">{t("Select ")}{jobLabels[key].toLowerCase()}</option>
                        {options.map((x) => (
                            <option key={x} value={x}>{x === "all" ? t("All statuses") : x.charAt(0).toUpperCase()+x.slice(1)}</option>
                        ))}
                        {form[key] && !options.includes(form[key]) && (
                            <option>{form[key]}</option>
                        )}
                    </SelectOther>
                ) : [
                      "description",
                      "responsibilities",
                      "skills",
                      "screening_questions",
                  ].includes(key) ? (
                    <textarea
                        id={`job-${key}`}
                        disabled={busy}
                        rows={4}
                        placeholder={`Enter ${jobLabels[key].toLowerCase()}`}
                        aria-invalid={!!errors[key]}
                        value={form[key] || ""}
                        onChange={(e) => set(key, e.target.value)}
                    />
                ) : (
                    <input
                        id={`job-${key}`}
                        disabled={busy}
                        type={
                            key === "application_deadline"
                                ? "date"
                                : [
                                        "openings",
                                        "salary_min",
                                        "salary_max",
                                    ].includes(key)
                                  ? "number"
                                  : "text"
                        }
                        placeholder={`Enter ${jobLabels[key].toLowerCase()}`}
                        aria-invalid={!!errors[key]}
                        min={key === "openings" ? 1 : 0}
                        value={form[key] ?? ""}
                        onChange={(e) => set(key, e.target.value)}
                    />
                )}
                {key === "education" && <div className="employer-suggestions">{["10th pass","12th pass","ITI","Diploma","Graduate"].map(option=><button type="button" key={option} disabled={busy} onClick={()=>set(key,option)}>{option}</button>)}</div>}
                {key === "experience" && <div className="employer-suggestions">{["Fresher","Experienced","Fresher or experienced"].map(option=><button type="button" key={option} disabled={busy} onClick={()=>set(key,option)}>{option}</button>)}</div>}
                {errors[key] && (
                    <small className="field-error">{errors[key][0]}</small>
                )}
            </div>
        );
    };
    return (
        <div className="employer-live">
            <PageHead
                kicker={t("EMPLOYER WORKSPACE")}
                title={job ? t("Edit job requirement") : t("Create job requirement")}
                sub="Complete four steps, save a draft or preview before publishing."
            >
                <button className="btn primary" disabled={busy} onClick={()=>setTemplatesOpen(true)}><Layers3 aria-hidden="true"/>Use a template</button>
            </PageHead>
            <div className="employer-editor-context employer-editor-status"><span className="employer-company-icon"><Building2 aria-hidden="true"/></span><b>{data.employer.legal_name || data.employer.name}</b><Status tone={data.employer.status}>{data.employer.status === "verified" ? t("Verified") : data.employer.status === "rejected" ? t("Review required") : t("Pending verification")}</Status>{data.employer.status !== "verified" && <p>Save drafts. Approval needed to publish.</p>}<Link className="text-link" to="/employer/onboarding">View verification</Link></div>
            {data.employer.status === "rejected" && data.employer.review_remarks && <p className="employer-error">{t("Review remarks: ")}{data.employer.review_remarks}</p>}
            <Modal open={templatesOpen} onClose={()=>setTemplatesOpen(false)} title="Choose a job starting point" sub="Use a role starter or one of your saved requirements. Review every detail before publishing."><label className="field-label">{t("Search templates")}<input placeholder="Search by job title" value={templateQuery} onChange={e=>setTemplateQuery(e.target.value)}/></label><div className="employer-template-grid">{[...roleTemplates,...data.jobs.map(j=>({...j,templateSource:'Your saved requirement'}))].filter(t=>t.title.toLowerCase().includes(templateQuery.toLowerCase())).map((t,i)=><button key={`${t.id || t.title}-${i}`} onClick={()=>{setForm({...jobEmpty,industry:data.employer.industry,state:data.employer.state,district:data.employer.district,...Object.fromEntries(Object.keys(jobEmpty).filter(k=>!["status","application_deadline"].includes(k)&&t[k]!=null).map(k=>[k,t[k]])),hiring_locations:editableHiringLocations(t.hiring_locations)});setTemplatesOpen(false);setErrors({});setMessage("");setStep(0);setPreview(false);}}><small>{t.templateSource || 'Role starter'}</small><b>{t.title}</b><span>{t.department || 'Review and adapt to your role'} →</span></button>)}</div>{![...roleTemplates,...data.jobs].some(t=>t.title.toLowerCase().includes(templateQuery.toLowerCase()))&&<p>No templates match. Try another role title.</p>}</Modal>
            <section className="panel employer-job-editor employer-guided-editor">
                <div className="employer-step-tabs">
                    {jobSteps.map(([title], i) => { const Icon = stepIcons[i]; return (
                        <button
                            type="button"
                            disabled={busy}
                            aria-current={i === step && !preview ? "step" : undefined}
                            key={title}
                            className={i === step && !preview ? "active" : ""}
                            onClick={() => {
                                setStep(i);
                                setPreview(false);
                            }}
                        >
                            <span className="employer-step-icon"><Icon aria-hidden="true" /></span><span className="employer-step-copy"><small>Step {i + 1}</small><b>{title}</b></span>
                        </button>
                    ); })}
                </div>
                {(message || masterError) && (
                    <p role="alert" className="employer-error">
                        {message || masterError}
                    </p>
                )}
                {errors.status && (
                    <p role="alert" className="employer-error">
                        {errors.status[0]}
                    </p>
                )}
                {preview ? (
                    <div className="employer-job-preview"><h2>{form.title || "Untitled job"}</h2><p>{data.employer.legal_name || data.employer.name} · Review your requirement before publishing.</p>{data.employer.status!=="verified"&&<p className="employer-error">Company approval is required to publish. Save a draft while verification is pending.</p>}{jobSteps.map(([title,keys],i)=><section className="employer-preview-section" key={title}><header><h3>{title}</h3><button className="btn ghost" onClick={()=>{setStep(i);setPreview(false);}}>Edit section</button></header><dl>{keys.map(key=><div key={key}><dt>{jobLabels[key]}</dt><dd>{key === 'screening_questions' ? (form[key].length ? <ol>{form[key].map((q,i)=><li key={i}>{q.question} · {q.type === 'yes_no' ? t("Yes / No") : q.type === 'number' ? t("Number") : t("Short answer")} · {q.required ? t("Required") : t("Optional")}</li>)}</ol> : 'No screening questions') : key === 'hiring_locations' ? (form.hiring_locations.length ? <ul>{form.hiring_locations.map(place => <li key={place.id}>{formatJobLocation(place, true)}</li>)}</ul> : 'None') : form[key] || t("Not provided")}</dd></div>)}</dl></section>)}</div>
                ) : (
                    <>
                        <div className="employer-step-intro"><p>{["Define the role, workplace and number of people you need.", "Set clear eligibility and responsibilities for relevant candidates.", "Add salary and benefits so candidates understand the offer.", "Add screening questions and a deadline, then review your job."][step]}</p><span>{step+1} of 4 steps</span></div>
                        <div className="employer-section-stack">{jobSections[step].map(([heading,copy,keys],index)=>{const Icon=sectionIcons[heading];return <section className="employer-editor-section" key={heading} aria-labelledby={`job-section-${step}-${index}`}><header><span className="employer-section-icon"><Icon aria-hidden="true" /></span><div><h4 id={`job-section-${step}-${index}`}>{heading}</h4><p>{copy}</p></div><span className="employer-section-count">{keys.length} details</span></header><div className="employer-fields">{keys.map(field)}</div></section>;})}</div>
                    </>
                )}
                <footer className="employer-form-footer">
                    <button
                        className="btn ghost"
                        disabled={busy}
                        onClick={() => save("draft")}
                    >
                        <FileText aria-hidden="true" />{busy ? t("Saving…") : t("Save draft")}
                    </button>
                    <div>
                        {onClose && (
                            <button
                                className="btn ghost"
                                onClick={onClose}
                                disabled={busy}
                            >{t("Cancel")}</button>
                        )}
                        {step > 0 && !preview && (
                            <button
                                className="btn ghost"
                                disabled={busy}
                                onClick={() => setStep((s) => s - 1)}
                            >
                                <ChevronLeft aria-hidden="true" />{t("Back")}</button>
                        )}
                        {step < 3 && !preview ? (
                            <button
                                className="btn primary"
                                disabled={busy}
                                onClick={advance}
                            >{t("Continue")}<ArrowRight aria-hidden="true" />
                            </button>
                        ) : !preview ? (
                            <button
                                className="btn primary"
                                disabled={busy}
                                onClick={review}
                            >
                                Preview job<ArrowRight aria-hidden="true" />
                            </button>
                        ) : (
                            <>
                                <button
                                    className="btn ghost"
                                    disabled={busy}
                                    onClick={() => setPreview(false)}
                                >{t("Edit")}</button>
                                <button
                                    className="btn primary"
                                    disabled={
                                        busy ||
                                        data.employer.status !== "verified"
                                    }
                                    onClick={() => save("active")}
                                >
                                    {busy ? t("Saving…") : "Publish job"}
                                </button>
                            </>
                        )}
                    </div>
                </footer>
            </section>
        </div>
    );
}
