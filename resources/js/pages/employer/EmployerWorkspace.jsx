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
    BriefcaseBusiness, Sparkles, Send, CalendarDays, Copy, Pencil, CircleCheck, X,
    Plus,
    ShieldCheck,
    MapPin, GraduationCap, FileText, UsersRound, Banknote, SlidersHorizontal, ArrowRight, ChevronLeft, Layers3, Building2, Clock3, Laptop,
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
import JobRichText from './JobRichText.jsx';
import {Benefits, Locations, Qualification, Requirements} from './JobChoices.jsx';
import {JobText, JobPreferences, textOps} from '../../components/JobTerms.jsx';
import { hiringLocationLabels } from './HiringLocationFields.jsx';
import JobAddressInput from './JobAddressInput.jsx';
import { formatJobLocation } from '../../features/jobLocations.mjs';
import { HiringTable } from "./HiringWorkbench.jsx";

const jobEmpty = {
    title: "",
    department: "",
    job_type: "Full-Time",
    night_shift:false, internship_months:"", experience_years:"", average_incentive:"",
    requirements:{}, description_format:null, responsibilities_format:null,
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
function stepsFor(form) {
    const internship = form.job_type === "Internship";
    const pay = internship ? ["salary_min"] : {
        "Negotiable": [], "Incentive-based":["average_incentive"],
        "Fixed + incentive":["salary_min","average_incentive"],
    }[form.salary_type] || ["salary_min","salary_max"];
    return [
        ["About the role", ["title","department","industry","openings","job_type",
            ...(["Full-Time","Part-Time"].includes(form.job_type) ? ["night_shift"] : []),
            ...(internship ? ["internship_months"] : [])]],
        ["Workplace", ["workplace_type","state","district","location","hiring_locations"]],
        [internship ? "Stipend & benefits" : "Pay & benefits", [...(internship ? [] : ["salary_type"]),...pay,"benefits"]],
        ["Who can apply", ["education","experience",...(form.experience==="Experienced"?["experience_years"]:[]),"skills","requirements"]],
        ["What they’ll do", ["description","responsibilities"]],
        ["Applications", ["application_deadline","screening_questions"]],
    ];
}
const choiceIcons = {
    "Full-Time": BriefcaseBusiness, "Part-Time": Clock3, Contract: FileSignature,
    Internship: GraduationCap, Freelance: Laptop,
    "On-site": Building2, Remote: House, Hybrid: ArrowLeftRight, "Field Job": MapPin, "Fixed + incentive": TrendingUp,
    Fixed: Banknote, Hourly: Timer, "Incentive-based": TrendingUp, Negotiable: Handshake,
};
const roleTemplates = [
    {title:'Machine operator',department:'Production',description:'Operate production equipment following documented safety and quality standards.',responsibilities:'Set up equipment; monitor production; report faults; maintain a clean and safe work area.',skills:'Machine operation, safety procedures, quality checks',education:'ITI / relevant technical qualification',experience:'Fresher or experienced'},
    {title:'Warehouse associate',department:'Operations',description:'Support receiving, storage, picking and dispatch of warehouse goods.',responsibilities:'Check incoming goods; pick and pack orders; maintain stock records; follow warehouse safety procedures.',skills:'Inventory handling, basic numeracy, teamwork',education:'10th pass or equivalent',experience:'Fresher or experienced'},
    {title:'Customer support executive',department:'Customer service',description:'Help customers resolve queries through the company’s approved support channels.',responsibilities:'Respond to queries; record customer interactions; escalate unresolved issues; follow service standards.',skills:'Communication, basic computer skills, problem solving',education:'12th pass or equivalent',experience:'Fresher or experienced'},
];
const labelsFor = form => ({
    night_shift:"This is a night shift job", internship_months:"Internship duration (months)",
    average_incentive:"Average incentive / month (INR)", experience_years:"Minimum experience (years)",
    requirements:"Additional requirements",
    title: "Job title",
    department: "Department",
    job_type: "Job type",
    workplace_type: "Workplace type",
    state: "State",
    district: "City / district",
    location: form.workplace_type==="Field Job" ? "Which area will candidates work in?" : "Office address / location",
    hiring_locations: "Additional hiring locations",
    openings: "Number of openings",
    industry: "Industry / sector",
    description: "Job description",
    responsibilities: "Key responsibilities",
    skills: "Skills",
    education: "Educational qualification",
    experience: "Experience / fresher eligibility",
    salary_type: "Salary type",
    salary_min: form.job_type==="Internship" ? "Monthly stipend (INR)" :
        form.salary_type==="Hourly" ? "Minimum hourly rate (INR)" :
        form.salary_type==="Fixed + incentive" ? "Fixed salary / month (excluding incentives)" : "Minimum salary / month (INR)",
    salary_max: form.salary_type==="Hourly" ? "Maximum hourly rate (INR)" : "Maximum salary / month (INR)",
    benefits: "Benefits",
    screening_questions: "Screening questions",
    application_deadline: "Application deadline",
});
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
const optionalJobFields = ["benefits", "screening_questions", "skills", "requirements", "night_shift", "hiring_locations"];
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
    if (["company", "settings"].includes(page))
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
        <WorkspaceAction to="/employer/company" variant="secondary" icon={ShieldCheck}>{t("View verification")}</WorkspaceAction>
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
        const ops = textOps(form.description,form.description_format);
        ops.push({insert:description.slice((form.description || "").trim().length).trimStart()+"\n"});
        set("description",description,{description_format:JSON.stringify(ops)});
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
    const progress = useRef(null);
    const [editingPreview, setEditingPreview] = useState(false);
    const [checking, setChecking] = useState(false);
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
    const jobSteps = stepsFor(form);
    const jobLabels = labelsFor(form);
    const stages = [...jobSteps.map(([title])=>title), "Job preview"];
    const active = preview ? jobSteps.length : step;
    const keys = jobSteps[step][1];
    const nextStage = editingPreview ? jobSteps.length : step+1;
    const { master, districts, masterError } = useEmployerMasters(form.state);
    const set = (key, value, extra={}) => {
        if (["job_type","salary_type"].includes(key) && form[key]===value) return;
        setMessage("");
        setForm((f) => ({
            ...f,
            [key]: value,
            ...extra,
            ...(key==="salary_type" ? {salary_min:"",salary_max:"",average_incentive:""} : {}),
            ...(key==="job_type" && (value==="Internship" || f.job_type==="Internship") ?
                {salary_type:value==="Internship"?"Stipend":"Fixed",salary_min:"",salary_max:"",average_incentive:"",internship_months:""} : {}),
            ...(key==="job_type" && !["Full-Time","Part-Time"].includes(value) ? {night_shift:false} : {}),
            ...(key==="experience" && value!=="Experienced" ? {experience_years:""} : {}),
            ...(key === "state" ? { district: "" } : {}),
        }));
        const related = {
            salary_type:["salary_min","salary_max","average_incentive"], salary_min:["salary_max"],
            job_type:["internship_months"], experience:["experience_years"],
        };
        const cleared = [key,...Object.keys(extra),...(related[key] || [])];
        setErrors(current=>Object.fromEntries(Object.entries(current).filter(([name])=>!cleared.includes(name.split(".")[0]))));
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
        if (form.job_type==="Internship") payload.salary_type="Stipend";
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
            const index = jobSteps.findIndex((x) => x[1].includes(key?.split(".")[0].replace(/_format$/,"")));
            if (index >= 0) setStep(index);
            setPreview(false);
        } finally {
            setBusy(false);
        }
    };
    const validateStep = (index) => {
        const next = {};
        const fields = jobSteps[index][1];
        fields.filter(k => !optionalJobFields.includes(k)).forEach(k => {
            if (!String(form[k] ?? "").trim()) next[k] = [t("{field} is required before publishing.",{field:t(jobLabels[k])})];
        });
        if (fields.includes("hiring_locations")) form.hiring_locations.forEach((place, i) => {
            Object.entries(hiringLocationLabels).forEach(([key, label]) => {
                if (!place[key]?.trim()) next[`hiring_locations.${i}.${key}`] = [t("{field} is required before publishing.",{field:t(label)})];
            });
        });
        if (fields.includes("openings") && (!Number.isInteger(Number(form.openings)) || Number(form.openings) < 1 || Number(form.openings) > 100000)) next.openings = ["Enter between 1 and 100,000 openings."];
        for (const key of fields) {
            const value = form[key];
            if (value==null || value==="") continue;
            if (["salary_min","salary_max","average_incentive"].includes(key) &&
                (!Number.isInteger(Number(value)) || value<0 || value>4294967295)) next[key]=[t("Enter a whole amount of zero or more.")];
            if (key==="internship_months" && (!Number.isInteger(Number(value)) || value<1 || value>120))
                next[key]=[t("Enter a duration from 1 to 120 months.")];
            if (key==="experience_years" && (value<0.01 || value>80 || !/^\d+(\.\d{1,2})?$/.test(value)))
                next[key]=[t("Enter 0.01 to 80 years, with up to two decimal places.")];
            if ((key==="description" && value.length>10000) || (key==="responsibilities" && value.length>5000) ||
                (["skills","benefits"].includes(key) && value.length>3000)) next[key]=[t("Shorten this text before continuing.")];
        }
        if (fields.includes("requirements")) {
            const req = form.requirements || {};
            for (const key of ["age_min","age_max","distance"]) {
                const n = Number(req[key]);
                if (req[key]!=="" && req[key]!=null && (!Number.isInteger(n) || (key==="distance" ? n<1 || n>10000 : n<18 || n>100)))
                    next["requirements."+key]=[t(key==="distance" ? "Enter a distance of 1 to 10,000 km." : "Enter an age from 18 to 100.")];
            }
            if (req.age_min && req.age_max && Number(req.age_min)>Number(req.age_max))
                next["requirements.age_max"]=[t("Maximum age must be at least the minimum age.")];
        }
        if (fields.includes("salary_max") && form.salary_min !== "" && form.salary_max !== "" && form.salary_max != null && Number(form.salary_max) < Number(form.salary_min)) next.salary_max = [t("Maximum pay must be at least the minimum pay.")];
        const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
        if (fields.includes("screening_questions")) form.screening_questions.forEach((q,i)=>{ if(!q.question.trim()) next[`screening_questions.${i}.question`] = [t("Enter a question or remove this row.")]; });
        if (fields.includes("application_deadline") && form.application_deadline && form.application_deadline < today) next.application_deadline = ["Choose today or a future deadline."];
        if (Object.keys(next).length) {
            setErrors(next); setMessage(t("Complete the highlighted fields to continue. You can still save a draft.")); setStep(index); setPreview(false);
            requestAnimationFrame(() => document.getElementById(`job-${Object.keys(next)[0]}`)?.focus());
            return false;
        }
        setErrors({}); setMessage(""); return true;
    };
    const goTo = target => {
        setEditingPreview(false);
        setMessage("");
        setErrors({});
        setStep(Math.min(target,jobSteps.length-1));
        setPreview(target === jobSteps.length);
    };
    const advance = () => {
        const first = nextStage === jobSteps.length ? 0 : step;
        for (let i = first; i < nextStage; i++) if (!validateStep(i)) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) goTo(nextStage);
        else {
            if (progress.current?.getBoundingClientRect().top < 0) progress.current.scrollIntoView({block:"start"});
            setChecking(true);
        }
    };
    useEffect(() => {
        if (!checking) return;
        const timer = setTimeout(() => {
            setChecking(false);
            goTo(nextStage);
        }, 650);
        return () => clearTimeout(timer);
    }, [checking,nextStage]);
    const previousStage = useRef(active);
    useEffect(() => {
        if (previousStage.current === active) return;
        previousStage.current = active;
        progress.current?.focus({preventScroll:true});
        if (progress.current?.getBoundingClientRect().top < 80) progress.current.scrollIntoView({block:"start"});
    }, [active]);
    const previewValue = key => {
        const value = form[key];
        if (key==="night_shift") return value ? t("Yes") : t("No");
        if (key==="requirements") return <JobPreferences job={form}/>;
        if (key==="description" || key==="responsibilities") return <JobText text={value} format={form[key+"_format"]}/>;
        if (key === "screening_questions") return value.length ? <ol>{value.map((q,i)=>
            <li key={i}>{q.question} · {q.type === "yes_no" ? t("Yes / No") : q.type === "number" ? t("Number") : t("Short answer")} · {q.required ? t("Required") : t("Optional")}</li>)}</ol> : t("No screening questions");
        if (key === "hiring_locations") return value.length ? <ul>{value.map(place =>
            <li key={place.id}>{formatJobLocation(place,true)}</li>)}</ul> : t("None");
        if (value == null || value === "") return t("Not provided");
        if (key === "benefits") return value.split(/,\s*/).map(item=>benefitChoices.includes(item) ? t(item) : item).join(", ");
        if (["job_type","salary_type","workplace_type","education","experience"].includes(key)) return t(value);
        if (["salary_min","salary_max","openings","average_incentive","internship_months","experience_years"].includes(key)) return new Intl.NumberFormat(intlLocale).format(value);
        if (key === "application_deadline") return new Intl.DateTimeFormat(intlLocale,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(value));
        return value;
    };
    const reuseRole = source => {
        const additions = Object.fromEntries(reusableFields.filter(key=>!form[key] && source[key]).map(key=>[key,source[key]]));
        setForm(current=>({...current,...additions}));
        setErrors(current=>Object.fromEntries(Object.entries(current).filter(([key])=>!(key in additions))));
        setMessage("");
    };
    const field = (key) => {
        if (key==="night_shift") return <label className="wide job-night" key={key}>
            <input type="checkbox" id="job-night_shift" checked={!!form.night_shift} disabled={busy}
                onChange={event=>set(key,event.target.checked)}/>{t(jobLabels[key])}
        </label>;
        if (key==="requirements") return <Requirements key={key} {...{form,set,master,busy,errors}}/>;
        if (key==="description" || key==="responsibilities") return <JobRichText key={key}
            name={key} label={t(jobLabels[key])} value={form[key] || ""} format={form[key+"_format"]}
            placeholder={key==="description" ? t("What will a typical day look like?") : t("List the main tasks for this role")}
            disabled={busy} error={errors[key] || errors[key+"_format"]}
            onChange={(text,format)=>set(key,text,{[key+"_format"]:format})}/>;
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
                  ? ["On-site", "Remote", "Hybrid", "Field Job"]
                  : key === "salary_type"
                    ? ["Fixed", "Incentive-based", "Fixed + incentive", "Hourly", "Negotiable"]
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
                        "location",
                        "job_type",
                        "workplace_type",
                        "salary_type",
                        "education",
                        "experience",
                        "experience_years",
                        "internship_months",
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
                    <Benefits choices={benefitChoices} value={form.benefits} busy={busy} onChange={value=>set(key,value)}/>
                ) : ["education","experience"].includes(key) ? (
                    <Qualification name={key} value={form[key]} master={master} busy={busy} onChange={value=>set(key,value)}/>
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
                ) : (
                    <input
                        id={`job-${key}`}
                        disabled={busy}
                        type={
                            key === "application_deadline"
                                ? "date"
                                : [
                                        "average_incentive","experience_years","internship_months",
                                        "salary_min",
                                        "salary_max",
                                    ].includes(key)
                                  ? "number"
                                  : "text"
                        }
                        step={key==="experience_years" ? 0.01 : undefined}
                        placeholder={key==="internship_months" ? t("e.g. 6") : key==="experience_years" ? t("e.g. 2.5") :
                            key==="average_incentive" ? t("e.g. 5,000") : key==="department" ? t("e.g. Operations") :
                            key === "salary_min" ? t(form.salary_type==="Hourly"?"e.g. 150":"e.g. 15,000") : key === "salary_max" ? t(form.salary_type==="Hourly"?"e.g. 250":"e.g. 25,000") :
                            t("Enter {field}",{field:t(jobLabels[key]).toLowerCase()})}
                        aria-invalid={!!errors[key]}
                        min={key==="internship_months" ? 1 : key==="experience_years" ? 0.01 : key==="application_deadline" ? undefined : 0}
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
                {key==="workplace_type" && form.workplace_type==="Field Job" && <small className="job-field-help">
                    <MapPin size={14}/>{t("Candidates work mainly in the field, with occasional time in the office.")}
                </small>}
                {errors[key] && (
                    <small className="field-error">{t(errors[key][0])}</small>
                )}
            </div>
        );
    };
    return (
        <div className="employer-live job-compose">
            <PageHead title={preview ? t("Job preview") : job ? t("Edit job requirement") : t("Create job requirement")}>
                <WorkspaceAction icon={Layers3} variant="secondary" disabled={busy || checking} onClick={()=>setTemplatesOpen(true)}>{t("Use a template")}</WorkspaceAction>
            </PageHead>
            <JobCompany employer={data.employer}/>
            <Modal open={templatesOpen} onClose={()=>setTemplatesOpen(false)} title={t("Use a template")} sub={t("Choose a role or reuse a saved job. Check the details before publishing.")}><label className="field-label">{t("Search templates")}<input placeholder={t("Search by job title")} value={templateQuery} onChange={e=>setTemplateQuery(e.target.value)}/></label><div className="employer-template-grid">{[...roleTemplates,...data.jobs.map(j=>({...j,templateSource:'Your saved requirement'}))].filter(t=>t.title.toLowerCase().includes(templateQuery.toLowerCase())).map((item,i)=><button key={`${item.id || item.title}-${i}`} onClick={()=>{setForm({...jobEmpty,industry:data.employer.industry,state:data.employer.state,district:data.employer.district,...Object.fromEntries(Object.keys(jobEmpty).filter(k=>!["status","application_deadline"].includes(k)&&item[k]!=null).map(k=>[k,item[k]])),hiring_locations:editableHiringLocations(item.hiring_locations)});setTemplatesOpen(false);goTo(0);}}><small>{t(item.templateSource || 'Role starter')}</small><b>{item.title}</b><span>{item.department || t('Review and adapt to your role')} →</span></button>)}</div>{![...roleTemplates,...data.jobs].some(t=>t.title.toLowerCase().includes(templateQuery.toLowerCase()))&&<p>{t("No templates match. Try another role title.")}</p>}</Modal>
            <section className="panel employer-job-editor employer-guided-editor">
                <div className="job-progress" ref={progress} tabIndex={-1}>
                    <div role="status">
                        <span className="job-spark"><Sparkles size={20} aria-hidden="true"/></span>
                        <div>
                            <small>{t("Step {current} of {total}", {current:active+1,total:stages.length})}</small>
                            <h2>{t(stages[active])}</h2>
                        </div>
                        {!preview && <span className="job-next">{t("Up next · {section}", {section:t(stages[nextStage])})}</span>}
                    </div>
                    <div className="job-track">
                        {stages.map((title,i)=><button type="button" key={title} disabled={busy || checking || i > active}
                            aria-current={i === active ? "step" : undefined} aria-label={t(title)} title={t(title)}
                            onClick={()=>goTo(i)}/>)}
                    </div>
                </div>
                {checking && <div className="job-check" role="status"><CircleCheck size={20}/>{t("Step complete. Preparing {section}…",{section:t(stages[nextStage])})}</div>}
                <div className="job-stage" key={active} inert={checking ? "" : undefined}>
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
                                            onClick={event=>{event.preventDefault();goTo(i);setEditingPreview(true);}}>{t("Edit")}</WorkspaceAction>
                                    </summary>
                                    <dl>{keys.filter(key=>key!=="title" && (key!=="requirements" || Object.values(form.requirements || {}).some(Boolean)) && (key!=="skills" || form.skills)).map(key=>
                                        <div key={key}>
                                            <dt>{t(jobLabels[key])}</dt>
                                            <dd>{previewValue(key)}</dd>
                                        </div>)}</dl>
                                </details>)}
                        </div>
                    ) : (
                        <>
                            {step === 0 && <JobTitle form={form} set={set} jobs={data.jobs} error={errors.title} busy={busy} reuse={reuseRole}/>}
                            <section className="employer-editor-section">
                                <div className="employer-fields">
                                    {keys.filter(key=>!["title","hiring_locations","benefits","screening_questions","skills"].includes(key)).map(field)}
                                    {keys.includes("location") && <>
                                        {form.location?.trim() && <a className="text-link wide" target="_blank" rel="noopener noreferrer"
                                            href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([form.location,form.district,form.state,"India"].filter(Boolean).join(", "))}>
                                            <MapPin size={15}/>{t("Check address on Google Maps")}</a>}
                                        <Locations places={form.hiring_locations} states={master.states} busy={busy} errors={errors}
                                            onChange={value=>set("hiring_locations",value)}/>
                                    </>}
                                    {keys.includes("benefits") && <>
                                        {keys.includes("salary_max") && [form.salary_min,form.salary_max].every(v=>v!=="" && v!=null && Number(v)>=0) &&
                                            Number(form.salary_max)>=Number(form.salary_min) &&
                                            <output className="wide job-pay-summary">{t(form.salary_type)} · ₹{previewValue("salary_min")} – ₹{previewValue("salary_max")}</output>}
                                        <h4 className="wide">{t("Benefits")}</h4>
                                        {field("benefits")}
                                    </>}
                                    {keys.includes("screening_questions") && <>
                                        <div className="wide"><WalkInDetails {...{form,set,busy}}/></div>
                                        <h4 className="wide">{t("Screening questions")} · {form.screening_questions.length} / 20</h4>
                                        {field("screening_questions")}
                                    </>}
                                </div>
                            </section>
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
                                    onClick={() => goTo(step-1)}
                                >
                                    <ChevronLeft aria-hidden="true" />{t("Back")}</button>
                            )}
                            {!preview ? (
                                <button
                                    className="btn primary"
                                    disabled={busy}
                                    onClick={advance}
                                >{nextStage === jobSteps.length ? t("Preview job") : t("Continue")}<ArrowRight aria-hidden="true" />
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
                </div>
            </section>
        </div>
    );
}
