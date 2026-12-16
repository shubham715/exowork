import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { UserRound, Building2, GraduationCap, Check, LockKeyhole, BriefcaseBusiness, UsersRound, BookOpen } from "lucide-react";
import "./role-gateway.css";

const portals = [
  { id: "candidate", label: "Candidate", intent: "I want to work", icon: UserRound, visual: BriefcaseBusiness, eyebrow: "YOUR NEXT CHAPTER", title: "Your skills. Your next opportunity.", description: "Keep your profile, job opportunities and interview updates together. Take the next step in your career.", features: ["Build your career profile", "Discover suitable opportunities", "Keep track of your interviews"], preview: "A place for your next move", items: ["My profile", "Opportunities", "Interviews"], register: "candidate" },
  { id: "employer", label: "Employer", intent: "I want to hire", icon: Building2, visual: UsersRound, eyebrow: "BUILD YOUR TEAM", title: "Good people. A stronger team.", description: "Bring your hiring into one workspace. Post openings, discover suitable candidates and manage your next hire.", features: ["Post and manage your jobs", "Find candidates with relevant skills", "Follow your hiring progress"], preview: "Your hiring, organised", items: ["My jobs", "Candidates", "Hiring progress"], register: "employer" },
  { id: "center", label: "Training partner", intent: "I help people grow", icon: GraduationCap, visual: BookOpen, eyebrow: "TURN LEARNING INTO WORK", title: "More possibilities for every learner.", description: "Connect training with opportunity. Manage your batches, support candidates and follow their journey into work.", features: ["Manage batches and candidates", "Connect learners with opportunities", "Track placement progress"], preview: "Every learner. One workspace.", items: ["My batches", "Candidates", "Placements"], register: "training-center" },
];

export default function RoleGateway() {
  const {t} = useTranslation();
  const [selected, setSelected] = useState("candidate");
  const portal = portals.find(item => item.id === selected);
  const Visual = portal.visual;
  const loginLabels = {candidate: 'Log in as a candidate', employer: 'Log in as an employer', center: 'Log in as a training center'};
  return <section className="ex-gateway" aria-labelledby="gateway-heading">
    <div className="ex-wrap">
      <div className="ex-gateway-heading"><span>{t("ONE PLATFORM. YOUR POSSIBILITIES.")}</span><h2 id="gateway-heading">{t("Where would you like to go?")}</h2><p>{t("Choose your space. Let’s get you moving.")}</p></div>
      <div className="ex-gateway-shell" data-role={selected}>
        <div className="ex-gateway-picker" role="group" aria-label={t("Choose your account type")}>
          {portals.map(({ id, label, intent, icon: Icon }) => <button key={id} type="button" aria-pressed={selected === id} aria-controls="gateway-content" onClick={() => setSelected(id)}><span className="ex-gateway-role-icon"><Icon aria-hidden="true" /></span><span><strong>{t(label)}</strong><small>{t(intent)}</small></span><span className="ex-gateway-selected" aria-hidden="true">{selected === id && <Check size={14} />}</span></button>)}
        </div>
        <div id="gateway-content" className="ex-gateway-content" aria-live="polite" aria-atomic="true">
          <div key={selected} className="ex-gateway-copy"><span className="ex-gateway-eyebrow">{t(portal.eyebrow)}</span><h3>{t(portal.title)}</h3><p>{t(portal.description)}</p><ul>{portal.features.map(feature => <li key={feature}><Check aria-hidden="true" size={17} />{t(feature)}</li>)}</ul><div className="ex-gateway-actions"><Link className="ex-gateway-login" to={`/login?role=${portal.id}`}>{t(loginLabels[portal.id])}</Link><Link className="ex-gateway-register" to={`/register/${portal.register}`}>{t("Create an account")}</Link></div><small className="ex-gateway-secure"><LockKeyhole size={14} aria-hidden="true" />{t("Your own secure workspace")}</small></div>
          <div className="ex-gateway-preview" aria-hidden="true"><div className="ex-gateway-preview-top"><span>EXOWORK</span><span>{t("Your workspace")}</span></div><div className="ex-gateway-visual"><Visual strokeWidth={1.4} /></div><strong>{t(portal.preview)}</strong><div className="ex-gateway-preview-items">{portal.items.map((item, i) => <div key={item}><span>{React.createElement([portal.icon, portal.visual, Check][i], { size: 18 })}</span>{t(item)}<Check size={14} /></div>)}</div><span className="ex-gateway-preview-note">{t("Everything you need, in one place.")}</span></div>
        </div>
      </div>
    </div>
  </section>;
}
