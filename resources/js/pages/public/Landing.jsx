import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import React, { useEffect, useRef } from "react";
import {Link} from "react-router-dom";
import {
  ArrowUpRight,
  CalendarCheck,
  ClipboardList,
  MessageCircle,
  ShieldCheck,
  Target,
  TrendingUp,
  LockKeyhole,
  Undo2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import EnquiryForm from "./EnquiryForm.jsx";
import HeroSlider from "../../components/HeroSlider.jsx";
import RoleGateway from "../../components/RoleGateway.jsx";
import PublicHeader from "../../features/public-site/components/PublicHeader.jsx";
import PublicFooter from "../../features/public-site/components/PublicFooter.jsx";
import "./landing-reference.css";
import HomepageDiscovery from "./HomepageDiscovery.jsx";
import "./homepage-discovery.css";

const journey = [
  [
    ClipboardList,
    "Join a training batch",
    "Your training center adds your course, trainer and start date so everything stays organised.",
    "/journey/1.png",
  ],
  [
    ShieldCheck,
    "Choose how we contact you",
    "You decide whether you want job updates and reminders before we send any messages.",
    "/journey/2.png",
  ],
  [
    MessageCircle,
    "Tell us when you're ready",
    "A simple WhatsApp message lets you say when you are ready to start looking for work.",
    "/journey/3.png",
  ],
  [
    Target,
    "Find suitable jobs",
    "We match your skills, preferred location, salary and availability with suitable openings.",
    "/journey/4.png",
  ],
  [
    CalendarCheck,
    "Attend the interview",
    "We confirm the interview, send a reminder and keep you updated about the employer's decision.",
    "/journey/5.png",
  ],
  [
    TrendingUp,
    "Get support after joining",
    "We check in after you join and connect you with support if you need help settling into the role.",
    "/journey/6.png",
  ],
];
const flow = [
  [
    "Batch completed",
    "Digital Marketing & Computer Applications · Sitapura Computer Center",
  ],
  ["Ready for work", "Skills, preferred location and expected salary added"],
  ["Matched with 3 jobs", "Three suitable opportunities found"],
  ["Interview confirmed", "Reminder sent one day before, in Hindi"],
  ["Started the new job", "Follow-up support begins after joining"],
];
const searches = [
  [
    "01",
    "Jobs near your location",
    "Find verified openings close to home or in places where you are willing to move.",
    "/jobs/nearby-jobs.png",
  ],
  [
    "02",
    "Jobs for freshers",
    "Explore entry-level jobs where you can begin your career and build experience.",
    "/jobs/fresher.png",
  ],
  [
    "03",
    "Work from home roles",
    "Explore remote and hybrid jobs from verified employers.",
    "/jobs/wfh-jobs.png",
  ],
  [
    "04",
    "Part-time jobs",
    "Explore part-time opportunities that fit around your day.",
    "/jobs/women-jobs.png",
  ],
  [
    "05",
    "Internship opportunities",
    "Build practical skills and experience with an internship.",
    "/jobs/immidiate-joiner.png",
  ],
];
const roles = [
  ["Field Sales", "1,240 opportunities"],
  ["Customer Support", "980 opportunities"],
  ["Computer & Data Entry", "860 opportunities"],
  ["Retail & Counter Sales", "720 opportunities"],
  ["Warehouse Operations", "640 opportunities"],
  ["Digital Marketing", "520 opportunities"],
  ["Machine Operator", "480 opportunities"],
  ["Accounts & Finance", "390 opportunities"],
  ["Delivery & Logistics", "360 opportunities"],
  ["Office Administration", "310 opportunities"],
  ["Electrician & Technician", "280 opportunities"],
  ["Hospitality Staff", "240 opportunities"],
];
function Head({ k, t: title, children }) {
  const {t} = useTranslation();
  return (
    <div className="ex-head ex-reveal">
      <div className="ex-kicker">
        <i />
        {t(k)}
      </div>
      <h2>{t(title)}</h2>
      {children && <p>{children}</p>}
    </div>
  );
}

const discoveryLinks = ['/?browse=1#job-search','/?experience=fresher#job-search','/?workplace=remote#job-search','/?job_type=Part-Time#job-search','/?job_type=Internship#job-search'];
function DiscoverySections() {
  const {t, locale} = useTranslation();
  const searchTrack = useRef(null);
  useEffect(() => {
    const track = searchTrack.current;
    const mobile = window.matchMedia("(max-width: 720px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!track || !mobile.matches || reducedMotion.matches) return;

    const advance = () => {
      const card = track.querySelector("a");
      if (!card) return;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const step = card.getBoundingClientRect().width + gap;
      const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      track.scrollTo({ left: atEnd ? 0 : track.scrollLeft + step, behavior: "smooth" });
    };

    let timer = window.setInterval(advance, 3200);
    const pause = () => window.clearInterval(timer);
    const resume = () => {
      window.clearInterval(timer);
      timer = window.setInterval(advance, 3200);
    };
    track.addEventListener("pointerdown", pause);
    track.addEventListener("pointerup", resume);
    track.addEventListener("pointercancel", resume);
    return () => {
      window.clearInterval(timer);
      track.removeEventListener("pointerdown", pause);
      track.removeEventListener("pointerup", resume);
      track.removeEventListener("pointercancel", resume);
    };
  }, []);

  const moveSearches = (direction) => {
    const track = searchTrack.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.82, behavior: "smooth" });
  };
  return (
    <>
      <section className="ex-discovery ex-alt">
        <div className="ex-wrap">
          <div className="ex-discovery-head">
            <div className="ex-compact-title">
              <span>{t("Explore opportunities")}</span>
              <h2>{t("Find the kind of job you want.")}</h2>
              <p>{t("Start with one of the job searches candidates use most often.")}</p>
            </div>
            <div className="ex-slider-controls" aria-label={t("Opportunity slider controls")}>
              <button type="button" onClick={() => moveSearches(-1)} aria-label={t("Previous opportunities")}><ChevronLeft /></button>
              <button type="button" onClick={() => moveSearches(1)} aria-label={t("Next opportunities")}><ChevronRight /></button>
            </div>
          </div>
          <div className="ex-search-cards ex-reveal" ref={searchTrack}>
            {searches.map(([n, title, d, image], index) => (
              <Link to={discoveryLinks[index]} key={title}>
                <div className="ex-search-copy">
                  <small>{t("TRENDING AT #")}{n}</small>
                  <h3>{t(title)}</h3>
                  <p>{t(d)}</p>
                  <b>{t("Explore ")}<ArrowUpRight /></b>
                </div>
                <img src={locale === 'hi' ? journey[index][3] : image} alt="" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="ex-role-section">
        <div className="ex-wrap">
          <div className="ex-role-head">
            <div className="ex-hero-copy">
              <span>{t("Roles hiring now")}</span>
              <h2>{t("Popular jobs available now")}</h2>
            </div>
            <Link to="/?browse=1#job-search">{t("View all opportunities ")}<ArrowUpRight />
            </Link>
          </div>
          <div className="ex-role-grid ex-reveal">
            {roles.map(([title]) => (
              <Link to={`/?q=${encodeURIComponent(title)}#job-search`} key={title}>
                <div>
                  <h3>{t(title)}</h3>
                  <p>{t("Explore openings")}</p>
                </div>
                <ArrowUpRight />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function DashboardVisual() {
  const {t} = useTranslation();
  return (
    <div className="ex-visual">
      <div className="ex-dash">
        <header>
          <span>
            <i />
            <i />
            <i />
          </span>
          <b>app.exowork.in/dashboard</b>
        </header>
        <div className="ex-dash-body">
          <aside>
            {[1, 2, 3, 4, 5].map((x, i) => (
              <i className={i ? "" : "active"} key={x} />
            ))}
          </aside>
          <div className="ex-dash-main">
            <div className="ex-stats">
              {[
                [482, "Job-ready candidates"],
                [96, "Interviews this week"],
                [317, "Placed this quarter"],
              ].map(([n, l]) => (
                <div key={l}>
                  <b>{n}</b>
                  <small>{t(l)}</small>
                </div>
              ))}
            </div>
            <div className="ex-dash-chart">
              {[38, 52, 46, 68, 60, 82, 74].map((h, i) => (
                <i key={i} style={{ "--h": h + "%" }} />
              ))}
            </div>
            <div className="ex-people">
              {[
                [
                  "AR",
                  "Aarushi R.",
                  "Digital Marketing",
                  "Interview set",
                  "blue",
                ],
                ["MK", "Mohit K.", "Computer Applications", "Joined", "green"],
                ["PS", "Priya S.", "Social Media", "Matched", "amber"],
              ].map(([a, n, course, s, c]) => (
                <div key={a}>
                  <span className={c}>{a}</span>
                  <b>{n} · {t(course)}</b>
                  <em className={c}>{t(s)}</em>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="ex-float one">
        <span>
          <MessageCircle />
        </span>
        <div>
          <b>{t("Reminder sent")}</b>
          <small>{t("Interview tomorrow, 11:00 AM")}</small>
        </div>
      </div>
      <div className="ex-float two">
        <b>92%</b>
        <small>{t("Retained at day 30")}</small>
      </div>
    </div>
  );
}

function CareerProgression() {
  const {t, locale} = useTranslation();
  return (
    <section id="career-growth" className="ex-career-growth">
      <div className="ex-wrap">
        <div className="ex-career-panel ex-reveal">
          <div className="ex-career-copy">
            <span className="ex-career-label">{t("EXOWORK Career Progression")}</span>
            <h2>{t("Already working? Find your next better-paying role.")}</h2>
            <p>{t("This service is for experienced employees who want to grow. An EXOWORK career expert reviews your experience, skills and current salary, speaks with you about your next move, and recommends only selected jobs with a higher pay scale.")}</p>
            <div className="ex-career-for"><b>{t("Best for")}</b>{t(" Professionals with work experience looking for salary and role growth")}</div>
            <a href="#contact">{t("Talk to a career expert ")}<ArrowUpRight /></a>
          </div>
          <div className="ex-career-art">
            {locale === 'hi' ? <ol className="ex-career-steps">
              {[[ClipboardList, 'Share your experience'], [MessageCircle, 'Speak with an expert'], [TrendingUp, 'Get better-paying matches']].map(([Icon, label]) => (
                <li key={label}><Icon aria-hidden="true" />{t(label)}</li>
              ))}
            </ol> : <img
              src="/premium.png"
              alt={t("Career progression from sharing experience and speaking with an expert to receiving selected better-paying jobs")}
            />}
          </div>
        </div>
      </div>
    </section>
  );
}
export default function Landing() {
  const {t, locale} = useTranslation();
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.14 },
    );
    document
      .querySelectorAll(".ex-reveal,.ex-dash-chart")
      .forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return (
    <div className="ex-home" id="top">
      <PublicHeader />
      <main>
        <HeroSlider />
        <HomepageDiscovery />
        {window.exoworkHomepage?.showRoleGateway && <RoleGateway />}
        <DiscoverySections />
        <CareerProgression />
        <section id="pipeline">
          <div className="ex-wrap">
            <div className="ex-pipeline-layout">
              <div className="ex-pipeline-dashboard ex-reveal">
                <DashboardVisual />
              </div>
              <div className="ex-pipeline-roadmap">
                <Head
                  k="A clear journey from training to work"
                  t="See how a candidate finds and starts a job"
                >{t("Candidates always know what comes next, employers can follow the hiring progress, and training centers can offer help at the right time.")}</Head>
                <div className="ex-pipeline ex-reveal">
                  <header>
                    <span>{t('Candidate {code}', {code: 'EXO-CAN-100231'})}</span>
                    <b>
                      <i />{t("Current status")}</b>
                  </header>
                  <div className="ex-flow">
                    <i className="line" />
                    <i className="fill" />
                    <i className="traveler" />
                    {flow.map(([title, d], i) => (
                      <div
                        className={`ex-step ${i < 3 ? "active" : ""}`}
                        style={{ "--delay": i * 0.11 + "s" }}
                        key={title}
                      >
                        <strong>{i + 1}</strong>
                        <div>
                          <b>{t(title)}</b>
                          <p>{t(d)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section id="journey" className="ex-alt">
          <div className="ex-wrap">
            <Head
              k="How EXOWORK helps"
              t="Six simple steps from training to a new job"
            >{t("Everyone stays informed along the way, so candidates get support, employers can hire with confidence and training centers can see the results.")}</Head>
            <div className="ex-journey ex-reveal">
              {journey.map(([Icon, title, d, image], i) => (
                <article key={title}>
                  <span>0{i + 1}</span>
                  <img className="ex-journey-art" src={image} alt="" />
                  <div className={i % 2 ? "green" : "blue"}>
                    <Icon />
                  </div>
                  <h3>{t(title)}</h3>
                  <p>{t(d)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="audiences">
          <div className="ex-wrap">
            <Head
              k="Made for everyone involved"
              t="The right tools for candidates, employers and training centers"
            >{t("Each person gets a simple, private view with only the information and actions they need.")}</Head>
            <div className="ex-audiences ex-reveal">
              {[
                [
                  "dark",
                  "For employers",
                  "Post a job and meet suitable candidates",
                  "Add the skills, location and salary for your role. We help you reach candidates who match what you need.",
                  [
                    "Complete verification once, then post jobs easily",
                    "View your jobs, candidates and hiring history in one place",
                    "See which roles are open, filled or closed",
                  ],
                  "Employer guide",
                  "employer",
                ],
                [
                  "light",
                  "For training partners",
                  "Help more learners move into work",
                  "Add training batches and candidates, then quickly see who is ready for job opportunities.",
                  [
                    "Follow each candidate from training to joining",
                    "See placement progress for every center and batch",
                  ],
                  "Training partner guide",
                  "training-center",
                ],
                [
                  "soft",
                  "For candidates",
                  "One profile for jobs that suit you",
                  "Create your profile, choose where you want to work and receive useful updates in your preferred language.",
                  [
                    "Get clear WhatsApp updates at every step",
                    "Stay in control of your information and messages",
                  ],
                  "Candidate guide",
                  "candidate",
                ],
              ].map(([c, tag, title, d, list, go, role]) => (
                <article className={c} key={tag}>
                  <label>{t(tag)}</label>
                  <h3>{t(title)}</h3>
                  <p>{t(d)}</p>
                  <ul>
                    {list.map((x) => (
                      <li key={x}>{t(x)}</li>
                    ))}
                  </ul>
                  <a href={`/how-it-works?role=${role}`}>
                    {t(go)}
                    <ArrowUpRight />
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="automation" className="ex-alt">
          <div className="ex-wrap ex-automation">
            <div className="ex-whatsapp-image ex-reveal">
              {locale === 'hi' ? <div className="ex-chat-preview" aria-label={t('EXOWORK WhatsApp employment updates conversation')}>
                <header><MessageCircle aria-hidden="true" />{t('EXOWORK Updates')}</header>
                <p>{t('Your training has finished. Are you looking for a job right now?')}</p>
                <p>{t('Yes, I’m ready.')}</p>
                <p>{t('We found a job that matches your profile. Can you attend an interview this week?')}</p>
              </div> : <img src="/whatsapp.png" alt={t("EXOWORK WhatsApp employment updates conversation")} />}
            </div>
            <div>
              <div className="ex-kicker">
                <i />{t("Helpful updates, backed by real people")}</div>
              <h2 className="ex-auto-title">{t("Get timely WhatsApp updates without losing the human touch.")}</h2>
              <p className="ex-auto-sub">{t("Candidates receive useful reminders, and a real support person steps in whenever a question needs personal attention.")}</p>
              <div className="ex-features">
                {[
                  [
                    "01",
                    "You choose to receive updates",
                    "We only send WhatsApp messages after the candidate has agreed to receive them.",
                  ],
                  [
                    "02",
                    "Clear, timely updates",
                    "Candidates get helpful reminders at the right time, without unnecessary messages.",
                  ],
                  [
                    "03",
                    "Real help when it is needed",
                    "If a candidate has a question or concern, a support person follows up directly.",
                  ],
                ].map(([n, title, d]) => (
                  <div key={n}>
                    <span>{n}</span>
                    <div>
                      <b>{t(title)}</b>
                      <p>{t(d)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section id="trust" className="ex-alt">
          <div className="ex-wrap">
            <Head
              k="Trust & data"
              t="Your information stays private and protected"
            >{t("We protect personal details and give every candidate control over their information and communication preferences.")}</Head>
            <div className="ex-trust ex-reveal">
              {[
                [
                  ShieldCheck,
                  "Personal details are protected",
                  "Sensitive identity details are secured, partly hidden on screen and never included in regular messages or downloads.",
                ],
                [
                  Undo2,
                  "Stop messages at any time",
                  "Candidates can reply STOP or change their preferences whenever they no longer want updates.",
                ],
                [
                  LockKeyhole,
                  "Only the right people can see it",
                  "Employers see only their own jobs and shared candidates. Training centers see only their own batches.",
                ],
              ].map(([Icon, title, d]) => (
                <article key={title}>
                  <span>
                    <Icon />
                  </span>
                  <h3>{t(title)}</h3>
                  <p>{t(d)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="contact">
          <div className="ex-wrap">
            <div className="ex-cta">
              <div>
                <h2>{t("Ready to get started with EXOWORK?")}</h2>
                <p>{t("Whether you are looking for work, hiring or supporting candidates, tell us how we can help.")}</p>
                <div>
                  <a className="ex-btn grad" href="mailto:contact@exowork.in">{t("Email us")}</a>
                  <a className="ex-btn light" href="#enquiry-name">{t("Request a walkthrough")}</a>
                </div>
              </div>
              <EnquiryForm />
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
