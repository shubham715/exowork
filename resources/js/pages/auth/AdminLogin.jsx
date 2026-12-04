import React from "react";
import AuthLayout from "../../features/auth/components/AuthLayout.jsx";
import LoginForm from "../../features/auth/components/LoginForm.jsx";
import { ADMIN_LOGIN_ROLE } from "../../features/auth/authConfig.js";

export default function AdminLogin({backend = false}) {
  return (
    <AuthLayout admin>
      <LoginForm roles={[backend ? {...ADMIN_LOGIN_ROLE, id: "backend", label: "Backend member"} : ADMIN_LOGIN_ROLE]} backend={backend} admin />
    </AuthLayout>
  );
}
