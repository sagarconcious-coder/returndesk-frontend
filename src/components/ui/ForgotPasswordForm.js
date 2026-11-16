"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import styles from "../../styles/auth.module.scss";
import { useSnackbar } from "./SnackbarProvider";

// Shared by the dealer (/forgot-password) and admin (/admin/forgot-password) flows.
// forgotPassword(email) sends the OTP; resetPassword(email, otp, newPassword) applies it.
export default function ForgotPasswordForm({
  forgotPassword,
  resetPassword,
  loginPath = "/login",
  emailPlaceholder = "dealer@example.com",
}) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [step, setStep] = useState("email"); // email -> otp -> done
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => {
      setCooldown(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  const applyRetryAfter = (retryAfter) => {
    setResendAt(Date.now() + retryAfter * 1000);
    setCooldown(retryAfter);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await forgotPassword(email);
      showSnackbar(res?.message || "OTP sent", { type: "success" });
      applyRetryAfter(res?.data?.retryAfter ?? 60);
      setStep("otp");
    } catch (err) {
      setError(err.message);
      showSnackbar(err.message, { type: "error" });
      if (err.retryAfter !== undefined) applyRetryAfter(err.retryAfter);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    try {
      const res = await forgotPassword(email);
      showSnackbar(res?.message || "OTP resent", { type: "success" });
      applyRetryAfter(res?.data?.retryAfter ?? 60);
    } catch (err) {
      showSnackbar(err.message, { type: "error" });
      if (err.retryAfter !== undefined) applyRetryAfter(err.retryAfter);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(otp.trim())) {
      setError("OTP must be the 6-digit code from your email");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await resetPassword(email, otp.trim(), newPassword);
      showSnackbar(res?.message || "Password reset successfully", {
        type: "success",
      });
      setStep("done");
    } catch (err) {
      setError(err.message);
      showSnackbar(err.message, { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <Image src="/logo.png" alt="Aeidth" width={64} height={64} />
          <span className={styles.logoTagline}>
            RMA &amp; Repair Management
          </span>
        </div>

        {step === "email" && (
          <>
            <h1 className={styles.title}>Forgot Password?</h1>
            <p className={styles.subtitle}>
              Enter your email and we&apos;ll send you a reset code
            </p>
            <form className={styles.form} onSubmit={handleSendOtp}>
              <div className={styles.inputGroup}>
                <label>Email Address</label>
                <input
                  className={styles.input}
                  type="email"
                  placeholder={emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              {error && <p className={styles.error}>{error}</p>}
              <button
                className={styles.button}
                type="submit"
                disabled={loading}
              >
                {loading ? "Sending OTP..." : "Send OTP"}
              </button>
            </form>
          </>
        )}

        {step === "otp" && (
          <>
            <h1 className={styles.title}>Reset Password</h1>
            <p className={styles.subtitle}>
              We sent a 6-digit OTP to {email}
            </p>
            <form className={styles.form} onSubmit={handleReset}>
              <div className={styles.inputGroup}>
                <label>One-Time Password</label>
                <input
                  className={styles.input}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <label>New Password</label>
                <div className={styles.passwordWrap}>
                  <input
                    className={styles.input}
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                  />
                  <button
                    type="button"
                    className={styles.eyeBtn}
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-10-8-10-8a18.5 18.5 0 0 1 4.22-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M1 12s3-8 11-8 11 8 11 8-3 8-11 8-11-8-11-8Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className={styles.inputGroup}>
                <label>Confirm New Password</label>
                <input
                  className={styles.input}
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                />
              </div>

              {error && <p className={styles.error}>{error}</p>}
              <button
                className={styles.button}
                type="submit"
                disabled={loading}
              >
                {loading ? "Resetting..." : "Reset Password"}
              </button>
            </form>
            <p className={styles.footer}>
              Didn&apos;t get the code?{" "}
              {cooldown > 0 ? (
                <span>Resend in {cooldown}s</span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={loading}
                  className={styles.linkButton}
                >
                  Resend OTP
                </button>
              )}
            </p>
          </>
        )}

        {step === "done" && (
          <>
            <h1 className={styles.title}>Password Reset</h1>
            <p className={styles.subtitle}>
              Your password has been reset successfully.
            </p>
            <button
              className={styles.button}
              type="button"
              onClick={() => router.push(loginPath)}
            >
              Back to Login
            </button>
          </>
        )}

        {step !== "done" && (
          <p className={styles.footer}>
            Remembered your password? <a href={loginPath}>Login</a>
          </p>
        )}
      </div>
    </div>
  );
}