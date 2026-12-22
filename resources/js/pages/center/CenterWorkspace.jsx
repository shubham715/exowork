import {WorkspaceStats} from '../../components/WorkspaceUI.jsx';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import LoadingSkeleton from '../../components/LoadingSkeleton.jsx';
import React, { useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import {
    Users,
    CalendarDays,
    UserCheck,
    Layers3,
    RefreshCw,
    ArrowRight,
    Save,
} from "lucide-react";
import { PageHead, Panel, Status, Modal } from "../../components/UI";
import PartnerJobs from './PartnerJobs';
import CenterProfile from "./CenterProfile";
const date = (v) =>
    v
        ? new Date(
              v.length === 10 ? `${v}T00:00:00` : v.replace(" ", "T"),
          ).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
        : "Not scheduled";
const label = (v) => String(v || "Not recorded").replaceAll("_", " ");
function useWorkspace() {
    const nav = useNavigate(),
        [data, setData] = useState(null),
        [error, setError] = useState(""),
        [loading, setLoading] = useState(true);
    const load = () => {
        setLoading(true);
        setError("");
        return axios
            .get("/center-api/workspace")
            .then((r) => setData(r.data))
            .catch((e) => {
                if (e.response?.status === 401)
                    nav("/login", { replace: true });
                else
                    setError(
                        e.response?.data?.message ||
                            "Could not load center records. Please try again.",
                    );
            })
            .finally(() => setLoading(false));
    };
    useEffect(() => {
        load();
    }, []);
    return { data, error, loading, load };
}
function State({ state, children }) {
    const {t} = useTranslation();
    return state.loading ? (
        <LoadingSkeleton label={t("Loading center records…")}/>
    ) : state.error ? (
        <div className="center-workspace-state" role="alert">
            <p>{state.error}</p>
            <button className="btn ghost" onClick={state.load}>
                <RefreshCw />{t("Try again")}</button>
        </div>
    ) : (
        children
    );
}
function Empty({ children }) {
    return <p className="center-workspace-empty">{children}</p>;
}
function Metrics({ items }) {
    const {t} = useTranslation();
    return <WorkspaceStats items={items.map(([label,value,icon,meta])=>({
        label:t(label), value, icon, meta:t(meta)
    }))}/>;
}
export function AvailabilityPipeline() {
    const {t} = useTranslation();
    const state = useWorkspace(),
        p = state.data?.pipeline;
    return (
        <div className="center-workspace-page">
            <PageHead
                title={t("30-day placement pipeline")}
                sub={
                    p
                        ? `${date(p.from)} – ${date(p.to)} · Live training, interview and joining records`
                        : "Plan training completions and placement activity."
                }
            >
                <Link className="btn ghost" to="/center/batches">{t("View batches ")}<ArrowRight />
                </Link>
            </PageHead>
            <State state={state}>
                {p && (
                    <>
                        <Metrics
                            items={[
                                [
                                    "Candidates completing",
                                    p.metrics.completing,
                                    Users,
                                    "Registered learners in batches ending within 30 days",
                                ],
                                [
                                    "Upcoming interviews",
                                    p.metrics.interviews,
                                    CalendarDays,
                                    "Distinct candidates scheduled within 30 days",
                                ],
                                [
                                    "Upcoming joining",
                                    p.metrics.joining,
                                    UserCheck,
                                    "Distinct candidates with an expected joining date",
                                ],
                                [
                                    "Joining dates missing",
                                    p.metrics.undated,
                                    Layers3,
                                    "Pending candidates without a joining date",
                                ],
                            ]}
                        />
                        <Panel
                            title={t("Activity over the next 30 days")}
                            sub={t("Candidate counts by week. A candidate may appear in more than one stage or week.")}
                        >
                            <div className="pipeline-legend">
                                <span>
                                    <i className="completion" />
                                    {t("Training completion")}
                                </span>
                                <span>
                                    <i className="interview" />
                                    {t("Interview")}
                                </span>
                                <span>
                                    <i className="joining" />{t("Joining")}</span>
                            </div>
                            <div className="pipeline-chart-columns">
                                {p.weeks.map((w) => {
                                    const max = Math.max(
                                        1,
                                        ...p.weeks.flatMap((x) => [
                                            x.candidates,
                                            x.interviews,
                                            x.joining,
                                        ]),
                                    );
                                    return (
                                        <div
                                            key={w.from}
                                            className="pipeline-week"
                                        >
                                            <div className="pipeline-bars">
                                                {[
                                                    [
                                                        "candidates",
                                                        "completion",
                                                    ],
                                                    ["interviews", "interview"],
                                                    ["joining", "joining"],
                                                ].map(([key, tone]) => (
                                                    <div
                                                        key={key}
                                                        className="pipeline-bar-slot"
                                                        aria-label={`${key}: ${w[key]}`}
                                                    >
                                                        <b>{w[key]}</b>
                                                        <i
                                                            className={tone}
                                                            style={{
                                                                height: `${(w[key] / max) * 145}px`,
                                                            }}
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                            <span>
                                                {date(w.from)} – {date(w.to)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                            {!p.weeks.some(
                                (w) =>
                                    w.candidates || w.interviews || w.joining,
                            ) && (
                                <Empty>
                                    No dated activity in this window. Add batch
                                    end dates, interview schedules or expected
                                    joining dates to populate the chart.
                                </Empty>
                            )}
                        </Panel>
                        <Panel
                            title={t("Next three batches to complete")}
                            sub={t("Ordered by the nearest expected end date.")}
                        >
                            <div className="pipeline-roadmap">
                                {p.batches.map((b, i) => (
                                    <article key={b.id}>
                                        <span className="pipeline-step">
                                            {i + 1}
                                        </span>
                                        <div>
                                            <Status
                                                tone={
                                                    b.ends_on <= p.to
                                                        ? "ongoing"
                                                        : "upcoming"
                                                }
                                            >
                                                {b.ends_on <= p.to
                                                    ? "Within 30 days"
                                                    : "Beyond 30 days"}
                                            </Status>
                                            <h3>
                                                {b.code} ·{" "}
                                                {b.job_role ||
                                                    "Course not recorded"}
                                            </h3>
                                            <p>
                                                Expected completion{" "}
                                                {date(b.ends_on)}
                                            </p>
                                            <p>
                                                {b.candidate_count} registered
                                                candidates · {b.available_count}{" "}
                                                marked available
                                            </p>
                                        </div>
                                        <Link
                                            className="btn ghost"
                                            to={"/center/jobs?batch="+b.id}
                                        >{t("Find jobs")}<ArrowRight />
                                        </Link>
                                    </article>
                                ))}
                            </div>
                            {!p.batches.length && (
                                <Empty>
                                    No upcoming batches with an end date. Update
                                    training batches to build the roadmap.
                                </Empty>
                            )}
                        </Panel>
                        <p className="pipeline-note">
                            Forecasts use registered candidates, not batch
                            capacity. Training completion does not automatically
                            mean job readiness.{" "}
                            <Link to="/center/placements">
                                {t("Add missing joining dates")}
                            </Link>
                            .
                        </p>
                    </>
                )}
            </State>
        </div>
    );
}
function Details({ values }) {
    const {t} = useTranslation();
    return (
        <dl className="center-record-details">
            {Object.entries(values).map(([k, v]) => (
                <div key={k}>
                    <dt>{t(k)}</dt>
                    <dd>{v ?? t("Not recorded")}</dd>
                </div>
            ))}
        </dl>
    );
}
export function TrainingPartnerProfile() {
    const {t} = useTranslation();
    const state = useWorkspace(),
        p = state.data?.partner;
    return (
        <div className="center-workspace-page">
            <PageHead
                title={t("Training partner")}
                sub={t("Organization details linked to your registered center.")}
            />
            <State state={state}>
                {p ? (
                    <Panel title={p.name} sub={t("Saved organization record")}>
                        <Status
                            tone={
                                ["active", "verified"].includes(p.status)
                                    ? "active"
                                    : "pending"
                            }
                        >
                            {label(p.status)}
                        </Status>
                        <Details
                            values={{
                                "Legal name": p.legal_name,
                                PAN: p.pan,
                                "GST / Udyam": p.gst_udyam,
                                "Authorized person": p.authorized_person,
                                Contact: p.authorized_person_phone || p.phone,
                                Email: p.email,
                            }}
                        />
                        <p>
                            Organization identity is maintained through the
                            administration team.
                        </p>
                    </Panel>
                ) : (
                    <Panel title={t("Independent training center")}>
                        <p>
                            Your center has no linked training partner. Manage
                            its contact and location details in your profile.
                        </p>
                        <Link className="btn primary" to="/center/profile">
                            {t("Manage center profile")} <ArrowRight />
                        </Link>
                    </Panel>
                )}
            </State>
        </div>
    );
}
const titles = {
    jobs: [
        "Job opportunities",
        "Choose a batch to prioritize relevant roles and share openings with students.",
    ],
    interviews: [
        "Interview schedule",
        "Scheduled interviews and recorded outcomes. All interview times are IST.",
    ],
    placements: [
        "Placement outcomes",
        "Track selections, expected joining dates and confirmed employment.",
    ],
    performance: [
        "Center performance",
        "Placement counts calculated from your center’s saved records.",
    ],
};
export default function CenterWorkspace({ page }) {
    if (page === "settings")
        return (
            <div className="center-workspace-page">
                <CenterProfile />
            </div>
        );
    return <Records key={page} page={page} />;
}
function Records({ page }) {
    const {t} = useTranslation();
    const state = useWorkspace(),
        [query, setQuery] = useState(""),
        [batch, setBatch] = useState(""),
        [status, setStatus] = useState(""),
        [detail, setDetail] = useState(null),
        [joining, setJoining] = useState(""),
        [saving, setSaving] = useState(false),
        [saveError, setSaveError] = useState("");
    const [focus,setFocus]=useState(()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).has('follow'));
    const tomorrow = new Date(Date.now()+86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
    const follow = r=>page==='interviews'
        ? r.scheduled_at?.startsWith(tomorrow)&&!['completed','cancelled','no_show','selected','rejected'].includes(r.status)
        : !r.joined_on&&['selected','offered','joining_pending'].includes(r.status);
    const [title, sub] = titles[page],
        rows = Array.isArray(state.data?.[page]) ? state.data[page] : [],
        filtered = rows.filter(
            (r) =>
                (!focus||follow(r)) && (!batch || String(r.training_batch_id) === batch) && (!status || r.status === status) &&
                [
                    r.full_name,
                    r.candidate_code, r.batch_code,
                    r.title,
                    r.job_title,
                    r.employer_name,
                    r.location,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase()
                    .includes(query.toLowerCase()),
        );
    const open = (r) => {
            setDetail(r);
            setJoining(r.expected_joining_on || "");
            setSaveError("");
        },
        canEdit =
            detail &&
            !detail.joined_on &&
            ["selected", "offered", "joining_pending"].includes(detail.status);
    const save = async () => {
        setSaving(true);
        setSaveError("");
        try {
            await axios.patch(
                `/center-api/placements/${detail.id}/joining`,
                { expected_joining_on: joining || null },
                {
                    headers: {
                        "X-CSRF-TOKEN": document.querySelector(
                            'meta[name="csrf-token"]',
                        )?.content,
                    },
                },
            );
            setDetail(null);
            await state.load();
        } catch (e) {
            setSaveError(
                e.response?.data?.errors?.expected_joining_on?.[0] ||
                    e.response?.data?.message ||
                    "Could not save joining date.",
            );
        } finally {
            setSaving(false);
        }
    };
    return (
        <div className={page==="jobs"?"live-opportunities opportunity-browser partner-opportunities":"center-workspace-page"}>
            <PageHead title={t(title)} sub={t(sub)}>
                <button className="btn ghost" onClick={state.load}>
                    <RefreshCw />{t("Refresh")}</button>
            </PageHead>
            <State state={state}>
                {state.data &&
                    (page === "jobs" ? <PartnerJobs data={state.data}/> : page === "performance" ? (
                        <>
                            <Metrics
                                items={[
                                    [
                                        "Registered candidates",
                                        state.data.performance.candidates,
                                        Users,
                                        "Current center records",
                                    ],
                                    [
                                        "Available candidates",
                                        state.data.performance.available,
                                        Users,
                                        "Marked available",
                                    ],
                                    [
                                        "Selected candidates",
                                        state.data.performance.selected,
                                        UserCheck,
                                        "Distinct candidates with selection outcomes",
                                    ],
                                    [
                                        "Joined candidates",
                                        state.data.performance.joined,
                                        UserCheck,
                                        "Actual joining date recorded",
                                    ],
                                ]}
                            />
                            <Panel
                                title="Placement progress"
                                sub="Distinct candidate counts from saved outcomes; stages can overlap."
                            >
                                <div className="center-funnel">
                                    {[
                                        [
                                            "Completed interviews",
                                            state.data.performance.interviewed,
                                        ],
                                        [
                                            "Selected",
                                            state.data.performance.selected,
                                        ],
                                        [
                                            "Joined",
                                            state.data.performance.joined,
                                        ],
                                    ].map(([k, v]) => (
                                        <div key={k}>
                                            <span>{t(k)}</span>
                                            <b>{v}</b>
                                            <i>
                                                <em
                                                    style={{
                                                        width: `${state.data.performance.candidates ? Math.min(100, (v / state.data.performance.candidates) * 100) : 0}%`,
                                                    }}
                                                />
                                            </i>
                                        </div>
                                    ))}
                                </div>
                                <p>
                                    Joined share of registered candidates:{" "}
                                    {state.data.performance.candidates
                                        ? Math.round(
                                              (state.data.performance.joined /
                                                  state.data.performance
                                                      .candidates) *
                                                  100,
                                          )
                                        : 0}
                                    %. Retention will require recorded check-in
                                    outcomes.
                                </p>
                            </Panel>
                        </>
                    ) : (
                        <>
                            <div className="tp-records">
                              <button className={'btn '+(focus?'primary':'ghost')} aria-pressed={focus} onClick={()=>{setFocus(!focus);setStatus('')}}>{t(page==='interviews'?'Interviews tomorrow':'Pending joining')}</button>
                              {Array.from(new Set(rows.map(r=>r.status))).map(k=><button key={k} className={'btn '+(status===k?'primary':'ghost')} onClick={()=>setStatus(status===k?'':k)}>{t(label(k))} · {rows.filter(r=>(!focus||follow(r))&&r.status===k&&(!batch||String(r.training_batch_id)===batch)).length}</button>)}
                            </div>
                            <div className="tp-filters employer-list-filters">
                                <label>
                                    {t("Search records")}
                                    <input
                                        value={query}
                                        onChange={(e) =>
                                            setQuery(e.target.value)
                                        }
                                        placeholder={
                                            t("Search candidate, role or employer")
                                        }
                                    />
                                </label>
                                <label>{t("Training batch")}<select value={batch} onChange={e=>setBatch(e.target.value)}>
                                <option value="">{t("All batches")}</option>
                                {state.data.groups?.map(b=><option value={b.id} key={b.id}>{b.code} · {b.job_role}</option>)}
                            </select></label>
                            <label>{t("Status")}<select
                                        value={status}
                                        onChange={(e) =>
                                            setStatus(e.target.value)
                                        }
                                    >
                                        <option value="">{t("All statuses")}</option>
                                        {[
                                            ...new Set(
                                                rows.map((r) => r.status),
                                            ),
                                        ].map((s) => (
                                            <option key={s} value={s}>
                                                {label(s)}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                            <section className="workspace-card data-table">
                                <div className="table-scroll">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>
                                                    {t("Candidate")}
                                                </th>
                                                <th>{t("Employer / role")}</th>
                                                <th>
                                                    {page === "interviews"
                                                          ? t("Schedule")
                                                          : t("Joining")}
                                                </th>
                                                <th>{t("Status")}</th>
                                                <th>{t("Details")}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filtered.map((r) => (
                                                <tr key={r.id}>
                                                    <td>
                                                        <b>
                                                            {r.full_name ||
                                                                r.title}
                                                        </b>
                                                        <small>
                                                            {[r.candidate_code,r.batch_code].filter(Boolean).join(" · ")}</small>
                                                    </td>
                                                    <td>
                                                        {r.employer_name ||
                                                            "Employer not recorded"}
                                                        <small>
                                                            {r.job_title ||
                                                                [
                                                                    r.location,
                                                                    r.district,
                                                                    r.state,
                                                                ]
                                                                    .filter(
                                                                        Boolean,
                                                                    )
                                                                    .join(
                                                                        ", ",
                                                                    ) ||
                                                                "Location not recorded"}
                                                        </small>
                                                    </td>
                                                    <td>
                                                        {date(
                                                                  page ===
                                                                      "interviews"
                                                                      ? r.scheduled_at
                                                                      : r.joined_on ||
                                                                            r.expected_joining_on,
                                                              )}
                                                        <small>
                                                            {page ===
                                                            "interviews"
                                                                ? `${label(r.mode)} · ${r.scheduled_at?.slice(11, 16)}`
                                                                : page ===
                                                                    "placements"
                                                                  ? r.joined_on
                                                                      ? t("Actual joining")
                                                                      : t("Expected joining")
                                                                  : ""}
                                                        </small>
                                                    </td>
                                                    <td>
                                                        <Status>
                                                            {t(label(r.status))}
                                                        </Status>
                                                    </td>
                                                    <td>
                                                        <button
                                                            className="btn ghost"
                                                            onClick={() =>
                                                                open(r)
                                                            }
                                                            aria-label={`View ${r.full_name || r.title}`}
                                                        >{t("View ")}<ArrowRight />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {!filtered.length && (
                                    <Empty>
                                        {rows.length
                                            ? t("No records match these filters.")
                                            : t("No records have been recorded for this center yet.")}
                                    </Empty>
                                )}
                            </section>
                        </>
                    ))}
            </State>
            <Modal
                open={!!detail}
                onClose={() => {
                    if (!saving) setDetail(null);
                }}
                title={detail?.full_name || detail?.title || t("Record details")}
                sub={detail?.candidate_code}
                footer={
                    <>
                        <button
                            className="btn ghost"
                            disabled={saving}
                            onClick={() => setDetail(null)}
                        >{t("Close")}</button>
                        {page === "placements" && canEdit && (
                            <button
                                className="btn primary"
                                disabled={saving}
                                onClick={save}
                            >
                                <Save />
                                {saving ? t("Saving…") : "Save joining date"}
                            </button>
                        )}
                    </>
                }
            >
                {detail && (
                    <>
                        <Details
                            values={{
                                [t("Training batch")]: detail.batch_code,
                                Employer: detail.employer_name,
                                Role: detail.job_title || detail.title,
                                Status: t(label(detail.status)),
                                ...(page === "interviews"
                                    ? {
                                          Schedule: date(detail.scheduled_at),
                                          Time: detail.scheduled_at?.slice(
                                              11,
                                              16,
                                          ),
                                          Mode: detail.mode,
                                          Location: detail.location,
                                          Notes: detail.notes,
                                          [t("Attendance")]: detail.attendance_response,
                                      }
                                    : {
                                            "Offered on": date(
                                                detail.offered_on,
                                            ),
                                            "Joined on": date(detail.joined_on),
                                            "Monthly salary":
                                                detail.monthly_salary
                                                    ? `₹${Number(detail.monthly_salary).toLocaleString("en-IN")}`
                                                    : null,
                                        }
                                      ),
                            }}
                        />
                        {page === "placements" && canEdit && (
                            <label className="field-label">{t("Expected joining date")}<input
                                    type="date"
                                    value={joining}
                                    disabled={saving}
                                    onChange={(e) => setJoining(e.target.value)}
                                />
                                <small>
                                    Use the agreed joining date. Leave blank if
                                    it has not been scheduled.
                                </small>
                            </label>
                        )}
                        {saveError && (
                            <p role="alert" className="center-save-error">
                                {saveError}
                            </p>
                        )}
                    </>
                )}
            </Modal>
        </div>
    );
}
