"use client";

import ForgotPasswordForm from "../../../components/ui/ForgotPasswordForm";
import { forgotAdminPassword, resetAdminPassword } from "../../../components/lib/api";

export default function AdminForgotPasswordPage() {
  return (
    <ForgotPasswordForm
      forgotPassword={forgotAdminPassword}
      resetPassword={resetAdminPassword}
      loginPath="/admin/login"
      emailPlaceholder="admin@example.com"
    />
  );
}
