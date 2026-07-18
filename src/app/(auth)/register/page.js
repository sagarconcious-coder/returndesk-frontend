"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { requestOtp } from "../../../components/lib/api";
import Image from "next/image";
import styles from "../../../styles/auth.module.scss";
import { useSnackbar } from "../../../components/ui/SnackbarProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await requestOtp(email);
      showSnackbar(res?.message || "OTP sent", { type: "success" });
      const retryAfter = res?.data?.retryAfter ?? 60;
      sessionStorage.setItem(
        "otpResendAt",
        String(Date.now() + retryAfter * 1000),
      );
      router.push(`/verify-otp?email=${encodeURIComponent(email)}`);
    } catch (err) {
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
        <h1 className={styles.title}>Create Account</h1>
        <p className={styles.subtitle}>Enter your email to get started</p>
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.inputGroup}>
            <label>Email Address</label>
            <input
              className={styles.input}
              type="email"
              placeholder="dealer@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button className={styles.button} type="submit" disabled={loading}>
            {loading ? "Sending OTP..." : "Send OTP"}
          </button>
        </form>
        <p className={styles.footer}>
          Already have an account? <a href="/login">Login</a>
        </p>
      </div>
    </div>
  );
}
