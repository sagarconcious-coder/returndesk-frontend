"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { loginDealer } from "../../../components/lib/api";
import { saveToken } from "../../../components/hooks/useAuth";
import { disconnectSocket } from "../../../components/lib/socket";
import PasswordInput from "../../../components/ui/PasswordInput";
import styles from "../../../styles/auth.module.scss";

// useSearchParams needs a Suspense boundary in the App Router
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  // Set by the registration page after a successful sign-up
  const justRegistered = useSearchParams().get("registered") === "true";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const res = await loginDealer(email, password);
      saveToken(res.data.token, { remember });
      disconnectSocket(); // drop any socket still authenticated as a previous user
      localStorage.setItem("dealerName", res.data.username);
      router.push("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <Image src="/logo.png" alt="AEIDTH" width={56} height={56} />
          <span className={styles.logoTagline}>
            RMA &amp; Repair Management
          </span>
        </div>

        <h1 className={styles.title}>Welcome Back!</h1>
        <p className={styles.subtitle}>Sign in to your dealer account</p>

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

          <div className={styles.inputGroup}>
            <div className={styles.forgotRow}>
              <label>Password</label>
              <Link href="/forgot-password" className={styles.forgotLink}>
                Forgot Password?
              </Link>
            </div>
            <PasswordInput
              placeholder="••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <label className={styles.rememberRow}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            Remember me
          </label>

          {justRegistered && !error && (
            <p className={styles.success}>
              Registration submitted. You&apos;ll be able to sign in once an admin approves your account — we&apos;ll email you.
            </p>
          )}
          {error && <p className={styles.error}>{error}</p>}

          <button
            className={styles.button}
            type="submit"
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <p className={styles.footer}>
          Don&apos;t have an account? <Link href="/register">Register </Link>
        </p>
      </div>
    </div>
  );
}
