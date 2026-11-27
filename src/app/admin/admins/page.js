"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import { getAdminRole } from "../../../components/hooks/useAuth";
import {
  getAdminAdmins,
  createAdminAdmin,
  deactivateAdminAdmin,
  reactivateAdminAdmin,
  updateAdminAdminRole,
} from "../../../components/lib/api";
import styles from "../../rmas/page.module.scss";

function statusClass(status) {
  const map = {
    ACTIVE: styles.approved,
    INACTIVE: styles.rejected,
  };
  return map[status] || "";
}

export default function AdminAdminsPage() {
  const router = useRouter();
  const [isSuperAdmin, setIsSuperAdmin] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "ADMIN",
  });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const role = getAdminRole();
    if (role !== "super_admin") {
      router.replace("/admin/dashboard");
      return;
    }
    setIsSuperAdmin(true);
  }, [router]);

  const load = () => {
    setLoading(true);
    setError("");
    getAdminAdmins()
      .then((res) => setAdmins(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isSuperAdmin) load();
  }, [isSuperAdmin]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");
    setCreating(true);
    try {
      await createAdminAdmin(form);
      setForm({ name: "", email: "", password: "", role: "ADMIN" });
      setShowForm(false);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleDeactivate = async (id) => {
    setActingId(id);
    try {
      await deactivateAdminAdmin(id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReactivate = async (id) => {
    setActingId(id);
    try {
      await reactivateAdminAdmin(id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleRoleChange = async (id, role) => {
    setActingId(id);
    try {
      await updateAdminAdminRole(id, role);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  if (!isSuperAdmin) return null;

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
          <h2>Admins</h2>
          <button
            className={styles.btnPrimary}
            onClick={() => setShowForm((s) => !s)}
          >
            {showForm ? "Cancel" : "Create Admin"}
          </button>
        </div>

        {showForm && (
          <div
            className={styles.card}
            style={{ padding: "1.25rem", marginBottom: "1rem" }}
          >
            <form
              onSubmit={handleCreate}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
                maxWidth: 360,
              }}
            >
              <input
                className={styles.formInput}
                placeholder="Name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                required
              />
              <input
                className={styles.formInput}
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(e) =>
                  setForm((f) => ({ ...f, email: e.target.value }))
                }
                required
              />
              <input
                className={styles.formInput}
                type="password"
                placeholder="Password"
                value={form.password}
                onChange={(e) =>
                  setForm((f) => ({ ...f, password: e.target.value }))
                }
                required
              />
              <select
                className={styles.formInput}
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({ ...f, role: e.target.value }))
                }
              >
                <option value="ADMIN">Admin</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
              {formError && (
                <p style={{ color: "var(--status-rejected-text)" }}>
                  {formError}
                </p>
              )}
              <button
                className={styles.btnPrimary}
                type="submit"
                disabled={creating}
              >
                {creating ? "Creating…" : "Create"}
              </button>
            </form>
          </div>
        )}

        <div className={styles.card}>
          {loading ? (
            <div className={styles.empty}>Loading…</div>
          ) : error ? (
            <div className={styles.empty}>{error}</div>
          ) : admins.length === 0 ? (
            <div className={styles.empty}>No admins found.</div>
          ) : (
            <>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td>{a.email}</td>
                    <td>
                      <select
                        className={styles.formInput}
                        style={{ width: "auto" }}
                        value={a.role}
                        disabled={actingId === a.id}
                        onChange={(e) => handleRoleChange(a.id, e.target.value)}
                      >
                        <option value="ADMIN">Admin</option>
                        <option value="SUPER_ADMIN">Super Admin</option>
                      </select>
                    </td>
                    <td>
                      <span
                        className={`${styles.badge} ${statusClass(a.status)}`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td>
                      {a.status === "ACTIVE" ? (
                        <button
                          className={styles.viewBtn}
                          disabled={actingId === a.id}
                          onClick={() => handleDeactivate(a.id)}
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          className={styles.viewBtn}
                          disabled={actingId === a.id}
                          onClick={() => handleReactivate(a.id)}
                        >
                          Reactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Phones: the table is hidden below 720px, so show the same data as cards */}
            <div className={styles.cardList}>
              {admins.map((a) => (
                <div key={a.id} className={styles.rmaCard}>
                  <div className={styles.rmaCardTop}>
                    <strong>{a.name}</strong>
                    <span className={`${styles.badge} ${statusClass(a.status)}`}>{a.status}</span>
                  </div>
                  <div className={styles.rmaCardRow}>
                    <span className={styles.rmaCardLabel}>Email</span>
                    <span style={{ wordBreak: "break-all" }}>{a.email}</span>
                  </div>
                  <div className={styles.rmaCardRow}>
                    <span className={styles.rmaCardLabel}>Role</span>
                    <select
                      className={styles.formInput}
                      style={{ width: "auto" }}
                      value={a.role}
                      disabled={actingId === a.id}
                      onChange={(e) => handleRoleChange(a.id, e.target.value)}
                    >
                      <option value="ADMIN">Admin</option>
                      <option value="SUPER_ADMIN">Super Admin</option>
                    </select>
                  </div>
                  <div style={{ marginTop: "0.5rem" }}>
                    <button
                      className={styles.viewBtn}
                      disabled={actingId === a.id}
                      onClick={() => (a.status === "ACTIVE" ? handleDeactivate(a.id) : handleReactivate(a.id))}
                    >
                      {a.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
