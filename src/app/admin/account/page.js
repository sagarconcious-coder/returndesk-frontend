"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import { changeAdminPassword } from "../../../components/lib/api";
import { removeToken } from "../../../components/hooks/useAuth";
import { disconnectSocket } from "../../../components/lib/socket";
import styles from "../../rmas/page.module.scss";

export default function AdminAccountPage() {
  const router = useRouter();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (form.next.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (form.next !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      await changeAdminPassword({ current_password: form.current, new_password: form.next });
      setForm({ current: "", next: "", confirm: "" });
      // Changing the password revokes every existing admin session, including this one.
      setMessage("Password changed successfully. Please log in again…");
      setTimeout(() => {
        removeToken();
        disconnectSocket();
        router.push("/admin/login");
      }, 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const inputType = show ? "text" : "password";

  return (
    <DashboardLayout
      nav={ADMIN_NAV}
      pageTitles={ADMIN_PAGE_TITLES}
      fallbackTitle="Admin"
      logoutPath="/admin/login"
      nameStorageKey="adminName"
      defaultName="Admin"
    >
      <div className={styles.page}>
        <div className={styles.header}>
          <h2>Account</h2>
        </div>

        <div className={styles.card} style={{ padding: "1.25rem" }}>
          <h3 style={{ fontSize: "1rem", marginBottom: "0.75rem" }}>Change Password</h3>
          <form
            onSubmit={handleSubmit}
            style={{ display: "flex", flexDirection: "column", gap: "0.75rem", maxWidth: 360 }}
          >
            <input
              className={styles.formInput}
              type={inputType}
              placeholder="Current password"
              autoComplete="current-password"
              value={form.current}
              onChange={set("current")}
              required
            />
            <input
              className={styles.formInput}
              type={inputType}
              placeholder="New password (min 8 characters)"
              autoComplete="new-password"
              value={form.next}
              onChange={set("next")}
              minLength={8}
              required
            />
            <input
              className={styles.formInput}
              type={inputType}
              placeholder="Confirm new password"
              autoComplete="new-password"
              value={form.confirm}
              onChange={set("confirm")}
              minLength={8}
              required
            />
            <label style={{ display: "flex", gap: "0.4rem", alignItems: "center", fontSize: "0.8rem" }}>
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
              Show passwords
            </label>
            {error && <p style={{ color: "var(--status-rejected-text)" }}>{error}</p>}
            {message && <p style={{ color: "var(--status-approved-text)" }}>{message}</p>}
            <button className={styles.btnPrimary} type="submit" disabled={saving}>
              {saving ? "Saving…" : "Change Password"}
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
