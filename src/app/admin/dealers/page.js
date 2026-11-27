"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import { useDialog } from "../../../components/ui/DialogProvider";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import {
  getAdminDealers,
  approveAdminDealer,
  rejectAdminDealer,
} from "../../../components/lib/api";
import styles from "../../rmas/page.module.scss";

const TABS = [
  { label: "All", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Active", value: "ACTIVE" },
  { label: "Rejected", value: "REJECTED" },
];

function statusClass(status) {
  const map = {
    PENDING: styles.pendingApproval,
    ACTIVE: styles.approved,
    REJECTED: styles.rejected,
  };
  return map[status] || "";
}

export default function AdminDealersPage() {
  const { prompt } = useDialog();
  const [activeTab, setActiveTab] = useState("");
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Errors from actions (approve, reject, cancel…) — shown as a banner so the list stays visible
  const [actionError, setActionError] = useState("");
  const [actingId, setActingId] = useState(null);

  const load = () => {
    setLoading(true);
    setError("");
    getAdminDealers(activeTab)
      .then((res) => setDealers(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [activeTab]);

  const handleApprove = async (id) => {
    setActingId(id);
    try {
      await approveAdminDealer(id);
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (id) => {
    const reason = await prompt({
      title: "Reject dealer",
      label: "Reason for rejection",
      placeholder: "This is shown to the dealer",
      required: true,
      multiline: true,
      confirmLabel: "Reject",
      danger: true,
    });
    if (reason === null) return;
    setActingId(id);
    try {
      await rejectAdminDealer(id, reason);
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActingId(null);
    }
  };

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
          <h2>Dealers</h2>
        </div>

        <div className={styles.tabsWrap}>
          <div className={styles.tabs}>
            {TABS.map((t) => (
              <button
                key={t.label}
                className={`${styles.tab} ${activeTab === t.value ? styles.active : ""}`}
                onClick={() => setActiveTab(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            style={{ color: "var(--status-rejected-text)", margin: "0 0 0.75rem", display: "flex", gap: "0.75rem" }}
          >
            <span>{actionError}</span>
            <button type="button" className={styles.linkBtn} onClick={() => setActionError("")}>
              Dismiss
            </button>
          </div>
        )}
        <div className={styles.card}>
          {loading ? (
            <div className={styles.empty}>Loading…</div>
          ) : error ? (
            <div className={styles.empty}>{error}</div>
          ) : dealers.length === 0 ? (
            <div className={styles.empty}>No dealers found.</div>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Business</th>
                    <th>Email</th>
                    <th>Mobile</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {dealers.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <Link
                          href={`/admin/dealers/${d.id}`}
                          className={styles.rmaLink}
                        >
                          {d.full_name}
                        </Link>
                      </td>
                      <td>{d.business_name}</td>
                      <td>{d.email}</td>
                      <td>{d.mobile}</td>
                      <td>
                        <span
                          className={`${styles.badge} ${statusClass(d.status)}`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td>
                        {d.status === "PENDING" ? (
                          <div style={{ display: "flex", gap: "0.4rem" }}>
                            <button
                              className={styles.viewBtn}
                              disabled={actingId === d.id}
                              onClick={() => handleApprove(d.id)}
                            >
                              Approve
                            </button>
                            <button
                              className={styles.viewBtn}
                              disabled={actingId === d.id}
                              onClick={() => handleReject(d.id)}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={styles.cardList}>
                {dealers.map((d) => (
                  <div key={d.id} className={styles.rmaCard}>
                    <div className={styles.rmaCardTop}>
                      <Link
                        href={`/admin/dealers/${d.id}`}
                        className={styles.rmaCardNumber}
                      >
                        {d.full_name}
                      </Link>

                      <span
                        className={`${styles.badge} ${statusClass(d.status)}`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Business</span>
                      <span>{d.business_name}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Email</span>
                      <span>{d.email}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Mobile</span>
                      <span>{d.mobile}</span>
                    </div>
                    {d.status === "PENDING" && (
                      <div
                        style={{
                          display: "flex",
                          gap: "0.4rem",
                          marginTop: "0.3rem",
                        }}
                      >
                        <button
                          className={styles.viewBtn}
                          disabled={actingId === d.id}
                          onClick={() => handleApprove(d.id)}
                        >
                          Approve
                        </button>
                        <button
                          className={styles.viewBtn}
                          disabled={actingId === d.id}
                          onClick={() => handleReject(d.id)}
                        >
                          Reject
                        </button>
                      </div>
                    )}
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
