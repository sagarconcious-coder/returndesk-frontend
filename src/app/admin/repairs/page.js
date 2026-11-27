"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import { getAdminRepairs } from "../../../components/lib/api";
import styles from "../../rmas/page.module.scss";

const TABS = [
  { label: "All", value: "" },
  // Item has arrived at Aeidth and is waiting for a technician — the most actionable queue
  { label: "Pending", value: "PENDING" },
  { label: "In Progress", value: "IN_PROGRESS" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Unrepairable", value: "UNREPAIRABLE" },
];

function statusClass(status) {
  const map = {
    IN_PROGRESS: styles.underRepair,
    COMPLETED: styles.completed,
    UNREPAIRABLE: styles.rejected,
    PENDING: styles.pendingApproval,
  };
  return map[status] || "";
}

function statusLabel(status) {
  const map = {
    IN_PROGRESS: "In Progress",
    COMPLETED: "Completed",
    UNREPAIRABLE: "Unrepairable",
    PENDING: "Pending",
  };
  return map[status] || status;
}

export default function AdminRepairsPage() {
  const [activeTab, setActiveTab] = useState("");
  const [repairs, setRepairs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    setError("");
    getAdminRepairs(activeTab)
      .then((res) => setRepairs(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [activeTab]);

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
          <h2>Repairs</h2>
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

        <div className={styles.card}>
          {loading ? (
            <div className={styles.empty}>Loading…</div>
          ) : error ? (
            <div className={styles.empty}>{error}</div>
          ) : repairs.length === 0 ? (
            <div className={styles.empty}>No repairs found.</div>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>RMA No.</th>
                    <th>Product</th>
                    <th>Technician</th>
                    <th>Status</th>
                    <th>Started</th>
                    <th>Completed</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {repairs.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/admin/rmas/${r.rma_number}`} className={styles.rmaLink}>
                          {r.rma_number}
                        </Link>
                      </td>
                      <td>{r.product_name}</td>
                      <td>{r.technician_name || "—"}</td>
                      <td>
                        <span className={`${styles.badge} ${statusClass(r.status)}`}>
                          {statusLabel(r.status)}
                        </span>
                      </td>
                      <td style={{ color: "var(--text-muted)" }}>
                        {r.started_at ? new Date(r.started_at).toLocaleDateString("en-IN") : "—"}
                      </td>
                      <td style={{ color: "var(--text-muted)" }}>
                        {r.completed_at ? new Date(r.completed_at).toLocaleDateString("en-IN") : "—"}
                      </td>
                      <td>
                        <Link href={`/admin/rmas/${r.rma_number}`} className={styles.viewBtn}>
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={styles.cardList}>
                {repairs.map((r) => (
                  <div key={r.id} className={styles.rmaCard}>
                    <div className={styles.rmaCardTop}>
                      <Link href={`/admin/rmas/${r.rma_number}`} className={styles.rmaCardNumber}>
                        {r.rma_number}
                      </Link>
                      <span className={`${styles.badge} ${statusClass(r.status)}`}>
                        {statusLabel(r.status)}
                      </span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Product</span>
                      <span>{r.product_name}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Technician</span>
                      <span>{r.technician_name || "—"}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Started</span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {r.started_at ? new Date(r.started_at).toLocaleDateString("en-IN") : "—"}
                      </span>
                    </div>
                    <div style={{ marginTop: "0.3rem" }}>
                      <Link href={`/admin/rmas/${r.rma_number}`} className={styles.viewBtn}>
                        View
                      </Link>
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
