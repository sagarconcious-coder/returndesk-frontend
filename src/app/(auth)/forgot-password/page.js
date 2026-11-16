"use client";

import ForgotPasswordForm from "../../../components/ui/ForgotPasswordForm";
import { forgotPassword, resetPassword } from "../../../components/lib/api";

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm forgotPassword={forgotPassword} resetPassword={resetPassword} loginPath="/login" />;
}
