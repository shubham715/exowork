import React from "react";
import AuthLayout from "../../features/auth/components/AuthLayout.jsx";
import LoginForm from "../../features/auth/components/LoginForm.jsx";
import { ADMIN_LOGIN_ROLE } from "../../features/auth/authConfig.js";
import BrandLogo from "../../components/BrandLogo.jsx";
import { LanguageSelector, useTranslation } from "../../i18n/LocaleProvider.jsx";
import { WorkspaceHeader } from "../../components/WorkspaceUI.jsx";

export default function AdminLogin({backend = false}) {
  const {t} = useTranslation();
  if (backend) return (
    <div className="login-page bm-login">
      <main>
        <div className="bm-access admin-page">
          <div className="bm-bar"><BrandLogo/><LanguageSelector/></div>
          <WorkspaceHeader title={t('Backend member sign in')} description={t('Use the email and password your administrator gave you.')}/>
          <LoginForm admin backend roles={[{id:'backend', identifierLabel:'Work email', identifierPlaceholder:'name@example.com'}]}/>
        </div>
      </main>
    </div>
  );
  return (
    <AuthLayout admin>
      <LoginForm roles={[ADMIN_LOGIN_ROLE]} admin />
    </AuthLayout>
  );
}
