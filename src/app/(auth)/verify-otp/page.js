"use client";

import { useState, Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { verifyOtp, requestOtp } from "../../../components/lib/api";
import Image from "next/image";
import styles from "../../../styles/auth.module.scss";
import { useSnackbar } from "../../../components/ui/SnackbarProvider";

function VerifyOtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email");
  const { showSnackbar } = useSnackbar();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendAt, setResendAt] = useState(null);
  const [cooldown, setCoolDown] = useState(0);
  const [resending, setResending] = useState(false);

  // Read the real cooldown from sessionStorage only after mount, so the
  // server-rendered markup and the first client render match (both show 0).
  useEffect(() => {
    const stored = Number(sessionStorage.getItem("otpResendAt"));
    const at = stored || Date.now() + 60000;
    setResendAt(at);
    setCoolDown(Math.max(0, Math.ceil((at - Date.now()) / 1000)));
  }, []);

  useEffect(() => {
    if (!resendAt || cooldown <= 0) return;
    const timer = setInterval(() => {
      setCoolDown(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown, resendAt]);

  const applyRetryAfter = (retryAfter) => {
    const at = Date.now() + retryAfter * 1000;
    sessionStorage.setItem("otpResendAt", String(at));
    setResendAt(at);
    setCoolDown(retryAfter);
  };

  const handleResend = async () => {
    setResending(true);
    try {
      const res = await requestOtp(email);
      showSnackbar(res?.message || "OTP resent", { type: "success" });
      applyRetryAfter(res?.data?.retryAfter ?? 60);
    } catch (err) {
      showSnackbar(err.message, { type: "error" });
      if (err.retryAfter !== undefined) applyRetryAfter(err.retryAfter);
    } finally {
      setResending(false);
    }
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await verifyOtp(email, otp);
      const token = res.data.token;
      sessionStorage.setItem("regToken", token);
      showSnackbar(res?.message || "OTP verified", { type: "success" });
      router.push(`/register/details`);
    } catch (err) {
      setError(err.message);
      showSnackbar(err.message, { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  if (!email) {
    return (
      <div className={styles.container}>
        <div className={styles.card}>
          <h1 className={styles.title}>Email missing</h1>
          <p className={styles.subtitle}>We couldn&apos;t tell which email to verify. Please start again.</p>
          <button className={styles.button} type="button" onClick={() => router.push("/register")}>
            Back to Registration
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <Image src="/logo.png" alt="Aeidth" width={64} height={64} />
          <span className={styles.logoTagline}>
            RMA &amp; Repair Management
          </span>
        </div>
        <h1 className={styles.title}>Check Your Email</h1>
        <p className={styles.subtitle}>We sent a 6-digit OTP to {email}</p>
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.inputGroup}>
            <label>One-Time Password</label>
            <input
              className={styles.input}
              type="text"
              placeholder="Enter OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              required
            />
          </div>
          {error && <p className={styles.error}>{error}</p>}
          <button className={styles.button} type="submit" disabled={loading}>
            {loading ? "Verifying..." : "Verify OTP"}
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
              disabled={resending}
              className={styles.linkButton}
            >
              {resending ? "Resending..." : "Resend OTP"}
            </button>
          )}
        </p>
      </div>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense>
      <VerifyOtpForm />
    </Suspense>
  );
}
