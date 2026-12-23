import Avatar from '../../components/CandidateIdentity.jsx';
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
    MapPin, GraduationCap, FileText, Wallet, Gift, ClipboardList, UsersRound, Banknote, SlidersHorizontal, ArrowRight, ChevronLeft, Layers3, Building2, Clock3, Laptop,
    FileSignature, House, ArrowLeftRight, TrendingUp, Handshake, Timer, Minus, ChevronDown, Check,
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
import "./job-editor.css";
import HiringDashboard from './HiringDashboard.jsx';
import { WorkspaceAction } from '../../components/WorkspaceUI.jsx';
import PostedJobs from './PostedJobs.jsx';
import HiringLocationFields, { hiringLocationLabels } from './HiringLocationFields.jsx';
import JobAddressInput from './JobAddressInput.jsx';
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
        "Job details",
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
            "salary_type","salary_min","salary_max","benefits",
        ],
    ],
    [
        "Candidate requirements",
        [
            "description",
            "responsibilities",
            "skills",
            "education",
            "experience",
        ],
    ],
    ["Interviews & applications", ["application_deadline","screening_questions"]],
];
const jobSections = [
    [[BriefcaseBusiness, "About the role", ["department","industry","openings","job_type"]],
     [MapPin, "Workplace", ["state","district","location","workplace_type"]]],
    [[GraduationCap, "Who can apply", ["education","experience","skills"]],
     [FileText, "What they’ll do", ["description","responsibilities"]]],
    [[CalendarDays, "Applications", ["application_deadline"]],
     [ClipboardList, "Screening questions", ["screening_questions"]]],
];
const choiceIcons = {
    "Full-Time": BriefcaseBusiness, "Part-Time": Clock3, Contract: FileSignature,
    Internship: GraduationCap, Freelance: Laptop,
    "On-site": Building2, Remote: House, Hybrid: ArrowLeftRight,
    Fixed: Banknote, Hourly: Timer, "Incentive-based": TrendingUp, Negotiable: Handshake,
};
const roleTemplates = [
    {title:'Machine operator',department:'Production',description:'Operate production equipment following documented safety and quality standards.',responsibilities:'Set up equipment; monitor production; report faults; maintain a clean and safe work area.',skills:'Machine operation, safety procedures, quality checks',education:'ITI / relevant technical qualification',experience:'Fresher or experienced'},
    {title:'Warehouse associate',department:'Operations',description:'Support receiving, storage, picking and dispatch of warehouse goods.',responsibilities:'Check incoming goods; pick and pack orders; maintain stock records; follow warehouse safety procedures.',skills:'Inventory handling, basic numeracy, teamwork',education:'10th pass or equivalent',experience:'Fresher or experienced'},
    {title:'Customer support executive',department:'Customer service',description:'Help customers resolve queries through the company’s approved support channels.',responsibilities:'Respond to queries; record customer interactions; escalate unresolved issues; follow service standards.',skills:'Communication, basic computer skills, problem solving',education:'12th pass or equivalent',experience:'Fresher or experienced'},
];
const stepIcons = [BriefcaseBusiness, UsersRound, CalendarDays, Eye];
const jobLabels = {
    title: "Job title",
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
    "Travel allowance","Overtime pay","Weekly pay","Joining bonus","Paid leave","Annual bonus",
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
        const fields = section?.keys ?? Object.keys(profileEmpty);
        if (section) body.append("section", section.id);
        fields.filter(k => k !== "document").forEach(k => body.append(k, form[k] ?? ""));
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
    if (page === "company" || page === "onboarding") {
        const edit = next => {
            if (busy) return;
            setError("");
            setErrors({});
            setSaved(false);
            setForm({...profileEmpty, ...data.employer, document:null});
            setSection(next);
        };
        return <CompanyOverview employer={data.employer} onboarding={page === "onboarding"} {...{edit, section, busy, saved, error, save, masterError}}
            onPhoto={employer => {
                setSaved(false);
                setData(d => ({...d, employer}));
                window.dispatchEvent(new Event("employer-profile-updated"));
            }}>
            {section && <EmployerFields compact keys={section.keys} data={form} set={set} errors={errors}
                master={master} districts={districts} existingDocument={data.employer.document_name}/>}
        </CompanyOverview>;
    }
    return (
        <div className="employer-live">
            <PageHead
                kicker={t("EMPLOYER WORKSPACE")}
                title="Primary contact & account"
                sub="Saved company details. Profile changes require a new review and return published jobs to drafts."
            />
            <Verification employer={data.employer} />
            <ProfilePassword />
            <Panel title={t("Account access")}>
                <p>Work email: {data.employer.email}</p>
                <p>Mobile: {data.employer.phone}</p>
            </Panel>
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
function JobCompany({employer}) {
    const {t} = useTranslation();
    const rejected = employer.status === "rejected";
    const verified = employer.status === "verified";
    return <section className="job-company">
        <span className="job-company-avatar"><Avatar src={employer.photo_url}>{employer.initials || <Building2/>}</Avatar></span>
        <div>
            <div className="job-company-title">
                <strong>{employer.legal_name || employer.name}</strong>
                <Status tone={employer.status}>{verified ? "Verified" : rejected ? "Review required" : "Pending verification"}</Status>
            </div>
            {!verified && <p>{t("Save drafts. Approval needed to publish.")}</p>}
            {rejected && employer.review_remarks && <p className="job-feedback"><b>{t("Review remarks: ")}</b>{employer.review_remarks}</p>}
        </div>
        <WorkspaceAction to="/employer/onboarding" variant="secondary" icon={ShieldCheck}>{t("View verification")}</WorkspaceAction>
    </section>;
}

const commonTitles = [
    "Sales executive", "Delivery driver", "Accountant", "Electrician", "Receptionist",
    "Data entry operator", "Office assistant", "Field sales executive", "Delivery partner",
    "Store manager", "Security guard", "Telecaller", "Welder", "Warehouse supervisor",
    "Truck driver", "Packing assistant", "Software developer", "HR executive", "Nurse",
];
const reusableFields = ["department","description","responsibilities","skills","education","experience"];

function JobTitle({form, set, jobs, error, busy, reuse}) {
    const {t} = useTranslation();
    const query = (form.title ?? "").trim().toLowerCase();
    const sources = [...jobs,...roleTemplates];
    const match = sources.find(item => item.title?.trim().toLowerCase() === query);
    const titles = [...new Set([...sources.map(item=>item.title),...commonTitles])]
        .filter(title => title && title.toLowerCase().includes(query) && title.toLowerCase() !== query)
        .slice(0,4);
    return <section className="job-title-block">
        <label htmlFor="job-title">{t("What role are you hiring for?")} <em className="employer-required">*</em></label>
        <div className="job-title-input">
            <BriefcaseBusiness size={19} aria-hidden="true"/>
            <input id="job-title" value={form.title ?? ""} disabled={busy} maxLength={255} autoComplete="off"
                placeholder={t("Job title, e.g. Warehouse supervisor")} aria-required="true" aria-invalid={!!error}
                aria-describedby={error ? "job-title-error" : undefined} onChange={e=>set("title",e.target.value)}/>
        </div>
        {error && <small id="job-title-error" className="field-error">{t(error[0])}</small>}
        {match && reusableFields.some(key=>!form[key] && match[key]) ?
            <button className="job-add-location" type="button" disabled={busy} onClick={()=>reuse(match)}>
                <Layers3 size={16}/>{t("Fill empty role and skills fields from this template")}
            </button> :
            !match && titles.length > 0 && <div className="job-title-picks">
                <span>{t("Suggestions")}</span>
                {titles.map(title=><button type="button" key={title} disabled={busy}
                    onClick={()=>set("title",title)}>{title}</button>)}
            </div>}
    </section>;
}

function WalkInDetails({form, set, busy}) {
    const {t,intlLocale} = useTranslation();
    const [open, setOpen] = useState(false);
    const [error, setError] = useState("");
    const add = event => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        if (!values.address.trim() || values.end < values.start || values.until <= values.from) {
            setError("Check the address, dates and interview hours.");
            return;
        }
        const date = value => new Intl.DateTimeFormat(intlLocale,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(value));
        const dates = values.start === values.end ? date(values.start) : date(values.start)+" – "+date(values.end);
        const description = [form.description?.trim(),t("Walk-in interview"),values.address.trim(),
            dates+" · "+values.from+" – "+values.until+" IST",values.notes.trim()].filter(Boolean).join("\n");
        if (description.length > 10000) return setError("Shorten the job description before adding more details.");
        set("description",description);
        setOpen(false);
    };
    return <>
        <button className="job-add-location" type="button" disabled={busy} onClick={()=>{setError("");setOpen(true);}}>
            <Plus size={16}/>{t("Add walk-in details to description")}
        </button>
        <Modal open={open} title={t("Walk-in interview")} onClose={()=>setOpen(false)}
            sub={t("These details will appear in the public job description.")}
            footer={<><WorkspaceAction variant="secondary" onClick={()=>setOpen(false)}>{t("Cancel")}</WorkspaceAction>
                <WorkspaceAction form="job-walk-in" type="submit" icon={Plus}>{t("Add to description")}</WorkspaceAction></>}>
            <form id="job-walk-in" className="form-grid" onSubmit={add}>
                <label className="wide">{t("Interview address")}<input name="address" required defaultValue={[form.location,form.district,form.state].filter(Boolean).join(", ")} placeholder={t("Area, street or worksite")}/></label>
                <label>{t("Start date")}<input name="start" type="date" required/></label>
                <label>{t("End date")}<input name="end" type="date" required/></label>
                <label>{t("Start time (IST)")}<input name="from" type="time" required/></label>
                <label>{t("End time (IST)")}<input name="until" type="time" required/></label>
                <label className="wide">{t("Interview instructions")}<textarea name="notes" maxLength={300} placeholder={t("e.g. Bring a copy of your resume")}/></label>
                {error && <small className="wide" role="alert">{t(error)}</small>}
            </form>
        </Modal>
    </>;
}

function JobEditor({ data, setData, setError, job, onClose }) {
    const {t, intlLocale} = useTranslation();
    const tabs = useRef(null);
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
            if (!String(form[k] ?? "").trim()) next[k] = [t("{field} is required before publishing.",{field:t(jobLabels[k])})];
        });
        if (index === 0) form.hiring_locations.forEach((place, i) => {
            Object.entries(hiringLocationLabels).forEach(([key, label]) => {
                if (!place[key]?.trim()) next[`hiring_locations.${i}.${key}`] = [t("{field} is required before publishing.",{field:t(label)})];
            });
        });
        if (index === 0 && (!Number.isInteger(Number(form.openings)) || Number(form.openings) < 1 || Number(form.openings) > 100000)) next.openings = ["Enter between 1 and 100,000 openings."];
        if (index === 0 && form.salary_min !== "" && form.salary_max !== "" && form.salary_max != null && Number(form.salary_max) < Number(form.salary_min)) next.salary_max = ["Maximum salary must be at least the minimum salary."];
        const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
        if (index === 2) form.screening_questions.forEach((q,i)=>{ if(!q.question.trim()) next[`screening_questions.${i}.question`] = [t("Enter a question or remove this row.")]; });
        if (index === 2 && form.application_deadline && form.application_deadline < today) next.application_deadline = ["Choose today or a future deadline."];
        if (Object.keys(next).length) {
            setErrors(next); setMessage(t("Complete the highlighted fields to continue. You can still save a draft.")); setStep(index); setPreview(false);
            requestAnimationFrame(() => document.getElementById(`job-${Object.keys(next)[0]}`)?.focus());
            return false;
        }
        setErrors({}); setMessage(""); return true;
    };
    const advance = () => { if (validateStep(step)) setStep(s => s + 1); };
    useEffect(() => {
        if (tabs.current?.getBoundingClientRect().top < 0) tabs.current.scrollIntoView({block:"start"});
    }, [step,preview]);
    const previewValue = key => {
        const value = form[key];
        if (key === "screening_questions") return value.length ? <ol>{value.map((q,i)=>
            <li key={i}>{q.question} · {q.type === "yes_no" ? t("Yes / No") : q.type === "number" ? t("Number") : t("Short answer")} · {q.required ? t("Required") : t("Optional")}</li>)}</ol> : t("No screening questions");
        if (key === "hiring_locations") return value.length ? <ul>{value.map(place =>
            <li key={place.id}>{formatJobLocation(place,true)}</li>)}</ul> : t("None");
        if (value == null || value === "") return t("Not provided");
        if (key === "benefits") return value.split(/,\s*/).map(item=>benefitChoices.includes(item) ? t(item) : item).join(", ");
        if (["job_type","salary_type","workplace_type"].includes(key)) return t(value);
        if (["salary_min","salary_max","openings"].includes(key)) return new Intl.NumberFormat(intlLocale).format(value);
        if (key === "application_deadline") return new Intl.DateTimeFormat(intlLocale,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(value));
        return value;
    };
    const review = () => { for(let i=0;i<jobSteps.length;i++) if(!validateStep(i)) return; setStep(jobSteps.length-1);setPreview(true); };
    const addLocation = () => {
        const locations = form.hiring_locations;
        set("hiring_locations", [...locations, {
            id: (locations.at(-1)?.id ?? -1) + 1, state: "", district: "", location: "",
        }]);
        requestAnimationFrame(()=>document.getElementById(`job-hiring_locations.${locations.length}.state`)?.focus());
    };
    const reuseRole = source => {
        const additions = Object.fromEntries(reusableFields.filter(key=>!form[key] && source[key]).map(key=>[key,source[key]]));
        setForm(current=>({...current,...additions}));
        setErrors(current=>Object.fromEntries(Object.entries(current).filter(([key])=>!(key in additions))));
        setMessage("");
    };
    const industryId = master.industries?.find(item=>item.name === form.industry)?.id;
    const suggestedSkills = (master.candidate_skills || [])
        .filter(skill=>industryId && skill.industry_ids?.some(id=>String(id)===String(industryId)))
        .filter(skill=>!(form.skills || "").toLowerCase().split(/,\s*/).includes(skill.name.toLowerCase()))
        .slice(0,6);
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
                {errors[key] && <small className="employer-error" role="alert">{t(errors[key][0])}</small>}
            </div>;
        }
        if (key === "screening_questions") {
            const update = (index, changes) => set(key, form[key].map((q,i)=>i===index?{...q,...changes}:q));
            return <div className="field-label wide screening-builder" key={key} id="job-screening_questions">
                <p className="screening-hint">{t("Ask candidates a question before they apply.")}</p>
                <div className="screening-list">{form[key].map((q,i)=><fieldset key={i} disabled={busy} className="screening-question" aria-label={t("Question {number}",{number:i+1})}>
                    <div className="screening-card-heading"><label htmlFor={`screening-${i}`}>{t("Question {number}",{number:i+1})}</label><button type="button" className="screening-remove" onClick={()=>set(key,form[key].filter((_,n)=>n!==i))} aria-label={t("Remove question {number}",{number:i+1})}><X size={16}/></button></div>
                    <input id={`screening-${i}`} value={q.question} maxLength={500} placeholder={t("e.g. Can you work rotational shifts?")} onChange={e=>update(i,{question:e.target.value})} aria-invalid={!!errors[`screening_questions.${i}.question`]}/>
                    <div className="screening-controls"><select aria-label={t("Answer type for question {number}",{number:i+1})} value={q.type} onChange={e=>update(i,{type:e.target.value})}><option value="text">{t("Short answer")}</option><option value="yes_no">{t("Yes / No")}</option><option value="number">{t("Number")}</option></select>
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
                    `field-label job-field-${key} ` +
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
                {key === "location" && data.employer.address && data.employer.address.length <= 255 &&
                    form.state === data.employer.state && form.district === data.employer.district && !form.location &&
                    <button className="job-copy-address" type="button" disabled={busy} onClick={()=>set(key,data.employer.address)}>
                        <Copy size={13}/>{t("Use company address")}
                    </button>}
                {key !== "benefits" && <label htmlFor={`job-${key}`}>{t(jobLabels[key])}{!optionalJobFields.includes(key) && <em className="employer-required"> *</em>}</label>}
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
                                {t(b)}{(form.benefits || "").split(/,\s*/).includes(b) ? <X size={14}/> : <Plus size={14}/>}
                            </label>
                        ))}
                    </div>
                ) : options && ["job_type", "workplace_type", "salary_type"].includes(key) ? (
                    <div className="job-options" role="group" aria-label={t(jobLabels[key])} id={`job-${key}`} tabIndex={-1}>
                        {options.map(option=>{
                            const Icon = choiceIcons[option];
                            return <button type="button" key={option} disabled={busy}
                                aria-pressed={form[key]===option} onClick={()=>set(key,option)}>
                                <Icon size={15} aria-hidden="true"/>{t(option)}
                            </button>;
                        })}
                    </div>
                ) : key === "openings" ? (
                    <div className="job-opening-row">
                    <div className="job-openings">
                        <button type="button" disabled={busy || Number(form.openings)<=1} aria-label={t("Decrease openings")}
                            onClick={()=>set(key,Number(form.openings)-1)}><Minus size={16}/></button>
                        <input id="job-openings" type="number" inputMode="numeric" min={1} max={100000}
                            value={form.openings ?? ""} disabled={busy} aria-invalid={!!errors[key]} placeholder="1"
                            onChange={e=>set(key,e.target.value)}/>
                        <button type="button" disabled={busy || Number(form.openings)>=100000} aria-label={t("Increase openings")}
                            onClick={()=>set(key,Math.max(1,Number(form.openings)+1))}><Plus size={16}/></button>
                    </div>
                    {[5,10,20].map(n=><button type="button" key={n} disabled={busy}
                        aria-pressed={Number(form.openings)===n} onClick={()=>set(key,n)}>{n}</button>)}
                    </div>
                ) : key === "location" ? (
                    <JobAddressInput id="job-location" value={form.location ?? ""} disabled={busy}
                        aria-invalid={!!errors.location} onChange={value=>set("location",value)}/>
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
                        <option value="">{t("Select {label}",{label:t(jobLabels[key]).toLowerCase()})}</option>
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
                        rows={3}
                        placeholder={key === "description" ? t("What will a typical day look like?") :
                            key === "skills" ? t("e.g. Inventory tracking, Excel, team coordination") : t("List the main tasks for this role")}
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
                        placeholder={key === "department" ? t("e.g. Operations") :
                            key === "salary_min" ? t("e.g. 15,000") : key === "salary_max" ? t("e.g. 25,000") :
                            t("Enter {field}",{field:t(jobLabels[key]).toLowerCase()})}
                        aria-invalid={!!errors[key]}
                        min={key === "openings" ? 1 : 0}
                        value={form[key] ?? ""}
                        onChange={(e) => set(key, e.target.value)}
                    />
                )}
                {key === "application_deadline" && <div className="employer-suggestions">
                    {[7,14,30].map(days=><button key={days} type="button" disabled={busy}
                        onClick={()=>set(key,new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(Date.now()+days*86400000))}>
                        {t("In {days} days",{days})}
                    </button>)}
                </div>}
                {key === "skills" && suggestedSkills.length > 0 && <div className="employer-suggestions">
                    {suggestedSkills.map(skill=><button key={skill.id} type="button" disabled={busy}
                        onClick={()=>set(key,[form.skills?.trim(),skill.name].filter(Boolean).join(", "))}>
                        <Plus size={13}/>{t(skill.name)}
                    </button>)}
                </div>}
                {["education","experience"].includes(key) && <div className="employer-suggestions">
                    {(key === "education" ? ["10th pass","12th pass","ITI","Diploma","Graduate"] :
                        ["Fresher","Experienced","Fresher or experienced"]).map(option=>
                        <button type="button" key={option} disabled={busy} aria-pressed={form[key]===option}
                            onClick={()=>set(key,option)}>{form[key]===option && <Check size={13}/>}{t(option)}</button>)}
                </div>}
                {errors[key] && (
                    <small className="field-error">{t(errors[key][0])}</small>
                )}
            </div>
        );
    };
    return (
        <div className="employer-live job-compose">
            <PageHead title={preview ? t("Job preview") : job ? t("Edit job requirement") : t("Create job requirement")}>
                <WorkspaceAction icon={Layers3} variant="secondary" disabled={busy} onClick={()=>setTemplatesOpen(true)}>{t("Use a template")}</WorkspaceAction>
            </PageHead>
            <JobCompany employer={data.employer}/>
            <Modal open={templatesOpen} onClose={()=>setTemplatesOpen(false)} title={t("Use a template")} sub={t("Choose a role or reuse a saved job. Check the details before publishing.")}><label className="field-label">{t("Search templates")}<input placeholder={t("Search by job title")} value={templateQuery} onChange={e=>setTemplateQuery(e.target.value)}/></label><div className="employer-template-grid">{[...roleTemplates,...data.jobs.map(j=>({...j,templateSource:'Your saved requirement'}))].filter(t=>t.title.toLowerCase().includes(templateQuery.toLowerCase())).map((item,i)=><button key={`${item.id || item.title}-${i}`} onClick={()=>{setForm({...jobEmpty,industry:data.employer.industry,state:data.employer.state,district:data.employer.district,...Object.fromEntries(Object.keys(jobEmpty).filter(k=>!["status","application_deadline"].includes(k)&&item[k]!=null).map(k=>[k,item[k]])),hiring_locations:editableHiringLocations(item.hiring_locations)});setTemplatesOpen(false);setErrors({});setMessage("");setStep(0);setPreview(false);}}><small>{t(item.templateSource || 'Role starter')}</small><b>{item.title}</b><span>{item.department || t('Review and adapt to your role')} →</span></button>)}</div>{![...roleTemplates,...data.jobs].some(t=>t.title.toLowerCase().includes(templateQuery.toLowerCase()))&&<p>{t("No templates match. Try another role title.")}</p>}</Modal>
            <section className="panel employer-job-editor employer-guided-editor">
                <div className="employer-step-tabs" ref={tabs}>
                    {[...jobSteps,["Job preview"]].map(([title], i) => {
                        const active = preview ? jobSteps.length : step;
                        const Icon = stepIcons[i];
                        return (
                        <button
                            type="button"
                            disabled={busy}
                            aria-current={i === active ? "step" : undefined}
                            key={title}
                            className={i === active ? "active" : ""}
                            onClick={() => {
                                if (i === jobSteps.length) return review();
                                setStep(i);
                                setPreview(false);
                            }}
                        >
                            <span className="employer-step-icon">{preview && i < active ? <Check aria-hidden="true"/> : <Icon aria-hidden="true" />}</span><span className="employer-step-copy"><small>{t("Step {number}",{number:i+1})}</small><b>{t(title)}</b></span>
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
                    <div className="employer-job-preview">
                        <h2>{form.title || t("Untitled job")}</h2>
                        {jobSteps.map(([title,keys],i)=>
                            <details className="employer-preview-section" key={title} open>
                                <summary>
                                    <ChevronDown size={18}/><h3>{t(title)}</h3>
                                    <WorkspaceAction variant="secondary" icon={Pencil} disabled={busy}
                                        aria-label={t("Edit {section}",{section:t(title)})}
                                        onClick={event=>{event.preventDefault();setStep(i);setPreview(false);}}>{t("Edit")}</WorkspaceAction>
                                </summary>
                                <dl>{keys.filter(key=>key!=="title").map(key=>
                                    <div key={key}>
                                        <dt>{t(jobLabels[key])}</dt>
                                        <dd>{previewValue(key)}</dd>
                                    </div>)}</dl>
                            </details>)}
                    </div>
                ) : (
                    <>
                        {step === 0 && <JobTitle form={form} set={set} jobs={data.jobs} error={errors.title} busy={busy} reuse={reuseRole}/>}
                        <div className="employer-section-stack">
                            {jobSections[step].map(([Icon,heading,keys],index)=>
                                <section className="employer-editor-section" key={heading} aria-labelledby={`job-section-${step}-${index}`}>
                                    <header>
                                        <span className="employer-section-icon"><Icon aria-hidden="true"/></span>
                                        <h4 id={`job-section-${step}-${index}`}>{t(heading)}</h4>
                                        {keys.includes("workplace_type") && <button type="button" className="job-add-location"
                                            disabled={busy} onClick={addLocation}><Plus size={15}/>{t("Add hiring location")}</button>}
                                        {keys.includes("screening_questions") && <small>{form.screening_questions.length} / 20</small>}
                                    </header>
                                    <div className="employer-fields">{keys.map(field)}
                                        {keys.includes("application_deadline") && <div className="wide">
                                            <WalkInDetails {...{form,set,busy}}/>
                                        </div>}
                                        {keys.includes("workplace_type") && form.location?.trim() && <a className="text-link wide" target="_blank" rel="noopener noreferrer"
                                            href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([form.location,form.district,form.state,"India"].filter(Boolean).join(", "))}>
                                            <MapPin size={15}/>{t("Check address on Google Maps")}</a>}
                                    </div>
                                </section>)}
                            {step === 0 && (form.hiring_locations.length > 0 || errors.hiring_locations) && field("hiring_locations")}
                            {step === 0 && <>
                                <section className="employer-editor-section">
                                    <header><span className="employer-section-icon"><Wallet size={18}/></span><h4>{t("Salary")}</h4></header>
                                    <div className="employer-fields">
                                        {["salary_type","salary_min","salary_max"].map(field)}
                                        {[form.salary_min,form.salary_max].every(v=>v!=="" && v!=null && Number(v)>=0) &&
                                            Number(form.salary_max)>=Number(form.salary_min) &&
                                            <output className="wide job-pay-summary">{t(form.salary_type)} · ₹{previewValue("salary_min")} – ₹{previewValue("salary_max")}</output>}
                                    </div>
                                </section>
                                <section className="employer-editor-section">
                                    <header><span className="employer-section-icon"><Gift size={18}/></span><h4>{t("Benefits")}</h4></header>
                                    <div className="employer-fields">{field("benefits")}</div>
                                </section>
                            </>}
                        </div>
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
                        {step < jobSteps.length - 1 && !preview ? (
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
                                {t("Preview job")}<ArrowRight aria-hidden="true" />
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
                                    {busy ? t("Saving…") : t("Publish job")}
                                </button>
                            </>
                        )}
                    </div>
                </footer>
            </section>
        </div>
    );
}
