import {useTranslation} from '../../../i18n/LocaleProvider.jsx';
import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import BrandLogo from "../../../components/BrandLogo.jsx";
import {LanguageSelector} from "../../../i18n/LocaleProvider.jsx";

export default function AuthLayout({ children, admin = false }) {
  const {t} = useTranslation();
  return (
    <div className={`login-page ${admin ? "admin-login-page" : ""}`}>
      <aside>
        <Link to="/" className="public-brand light" aria-label={t("EXOWORK home")}>
          <BrandLogo />
        </Link>
        <div>
          <div className="login-kicker">
            <ShieldCheck /> {admin ? t("SECURE ADMIN ACCESS") : t("OPPORTUNITY THAT LASTS")}
          </div>
          <h1 className={admin ? "admin-h1" : undefined}>{t("Skills meet opportunity.")}<br />{t("People build futures.")}</h1>
          <p>{t("EXOWORK brings verified jobs, trusted training partners and human support together—helping every candidate move confidently from preparation to placement and long-term growth.")}</p>
        </div>
        <small>© {new Date().getFullYear()}{t(" EXOWORK · Connecting skills to sustainable employment")}</small>
      </aside>
      <main><div className="exo-auth-language"><LanguageSelector /></div>{children}</main>
    </div>
  );
}
