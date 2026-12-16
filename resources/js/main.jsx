import {ImpersonationProvider} from './components/Impersonation.jsx';
import {LanguageSelector, LocaleProvider} from './i18n/LocaleProvider.jsx';
import "./bootstrap.js";
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./design-tokens.css";
import "./styles.css";
import "./roles.css";
import "./candidate-module.css";
import "./pages/candidate/candidate-registration-enhancements.css";
import "./pages/center/center-onboarding.css";
import "./pages/center/center-dashboard.css";
import "./pages/center/center-profile.css";
import "./brand-logo.css";
import "./workspace-headers.css";
import "./pages/candidate/candidate-profile.css";
import "./modal-forms.css";
import "./data-tables.css";
import "./scrollbars.css";
import "./admin-typography.css";

createRoot(document.getElementById("root")).render(
  <BrowserRouter
    future={{
      v7_relativeSplatPath: true,
      v7_startTransition: true,
    }}
  >
    <LocaleProvider><LanguageSelector placement="floating" /><ImpersonationProvider><App /></ImpersonationProvider></LocaleProvider>
  </BrowserRouter>,
);
import "./pages/center/center-workspace-pages.css";
import "./features/auth/components/auth-ui.css";

// Keep the shared workspace foundation after module styles.
import "./workspace-standards.css";

// Shared date controls and candidate layout follow legacy auth overrides.
import "./components/date-field.css";
import "./pages/candidate/candidate-registration-layout.css";

import './components/loading-skeleton.css';
import "./pages/employer/employer-registration-layout.css";
import "./i18n/locale.css";
