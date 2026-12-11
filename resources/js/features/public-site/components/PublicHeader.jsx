import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X, LayoutGrid } from "lucide-react";
import BrandLogo from "../../../components/BrandLogo.jsx";
import "./public-header.css";

const NAVIGATION = [["/jobs", "Find jobs"], ["journey", "How it works"], ["contact", "Contact"]];
const PortalButtons = ({candidateLogin}) => <><Link className="ex-portal employer" to="/login?role=employer">Employer<span className="ex-login-suffix"> Login</span></Link><Link className="ex-portal partner" to="/login?role=center">Training Partner</Link><Link className="ex-portal candidate" to={candidateLogin}>Candidate<span className="ex-login-suffix"> Login</span></Link></>;

export default function PublicHeader({candidateLogin = '/login?role=candidate'}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMenuOpen(false), [location.pathname, location.hash]);

  useEffect(() => {
    document.body.classList.toggle("menu-open", menuOpen);
    return () => document.body.classList.remove("menu-open");
  }, [menuOpen]);

  const goHome = () => {setMenuOpen(false);requestAnimationFrame(()=>window.scrollTo({top:0,behavior:"instant"}));};

  return (
    <header className="ex-nav">
      <div className="ex-wrap ex-nav-inner">
        <Link className="ex-brand" to="/" onClick={goHome} aria-label="EXOWORK home">
          <BrandLogo />
        </Link>
        <button
          type="button"
          className={`ex-menu-backdrop ${menuOpen ? "open" : ""}`}
          onClick={() => setMenuOpen(false)}
          aria-label="Close navigation menu"
          tabIndex={menuOpen ? 0 : -1}
        />
        <nav className={`ex-links ${menuOpen ? "open" : ""}`} aria-label="Main navigation">
          <div className="ex-drawer-head">
            <Link to="/" onClick={goHome} aria-label="EXOWORK home"><BrandLogo /></Link>
            <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <X />
            </button>
          </div>
          <p className="ex-drawer-label">Explore EXOWORK</p>
          {NAVIGATION.map(([id, label]) => id.startsWith("/") ? (
            <Link to={id} key={id} aria-current={location.pathname === id ? "page" : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>
          ) : (
            <a href={location.pathname === "/" ? `#${id}` : `/#${id}`} onClick={() => setMenuOpen(false)} key={id}>{label}</a>
          ))}
          <div className="ex-drawer-actions">
            <PortalButtons candidateLogin={candidateLogin} />
          </div>
        </nav>
        <div className="ex-nav-actions">
          <PortalButtons candidateLogin={candidateLogin} />
        </div>
        <button
          type="button"
          className={`ex-menu ${menuOpen ? "active" : ""}`}
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={19} strokeWidth={1.8}/> : <LayoutGrid size={19} strokeWidth={1.8}/>}
        </button>
      </div>
    </header>
  );
}
