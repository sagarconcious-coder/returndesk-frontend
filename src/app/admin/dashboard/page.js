"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import {
  getAdminDashboardStats,
  getAdminRmas,
  approveAdminRma,
  rejectAdminRma,
  requestPickupForRma,
  retryPickupForShipment,
} from "../../../components/lib/api";
import styles from "../../dashboard/page.module.scss";

const STAT_CONFIG = [
  { key: "pendingDealers", label: "Pending Dealers", color: "gray", href: "/admin/dealers" },
  { key: "pendingRmas", label: "Pending RMAs", color: "orange", href: "/admin/rmas" },
  { key: "activeRepairs", label: "Active Repairs", color: "blue", href: "/admin/repairs" },
  { key: "openShipments", label: "Open Shipments", color: "purple", href: "/admin/shipments" },
];

function statusClass(status) {
  const map = {
    "In Progress": styles.inProgress,
    Approved: styles.approved,
    Rejected: styles.rejected,
    "Under Repair": styles.underRepair,
    Completed: styles.completed,
    "Pending Approval": styles.pendingApproval,
    "Pending Pickup": styles.pickup,
    "Pickup Scheduled": styles.pickup,
    "Picked Up": styles.pickup,
    "In Transit": styles.pickup,
    "Out for Delivery": styles.pickup,
    "In Aeidth": styles.pickup,
    "Delivery Failed": styles.rejected,
  };
  return map[status] || styles.pending;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [recentRmas, setRecentRmas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recentLoading, setRecentLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState(null);

  const loadStats = () => {
    getAdminDashboardStats()
      .then((res) => setStats(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  const loadRecentRmas = () => {
    getAdminRmas()
      .then((res) => setRecentRmas((res.data || []).slice(0, 5)))
      .catch(() => setRecentRmas([]))
      .finally(() => setRecentLoading(false));
  };

  useEffect(() => {
    loadStats();
    loadRecentRmas();
  }, []);

  const handleApprove = async (id) => {
    setActingId(id);
    try {
      await approveAdminRma(id);
      loadRecentRmas();
      loadStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (id) => {
    const reason = window.prompt("Reason for rejection:");
    if (reason === null) return;
    setActingId(id);
    try {
      await rejectAdminRma(id, reason);
      loadRecentRmas();
      loadStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleRequestPickup = async (id) => {
    setActingId(id);
    try {
      await requestPickupForRma(id);
      loadRecentRmas();
      loadStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleRetryPickup = async (id, shipmentId) => {
    setActingId(id);
    try {
      await retryPickupForShipment(shipmentId);
      loadRecentRmas();
      loadStats();
    } catch (err) {
      setError(err.message);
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
          <div className={styles.greeting}>
            <h2>Admin Console</h2>
            <p>Overview of dealers, RMAs, repairs and shipments.</p>
          </div>
        </div>

        {error ? (
          <div className={styles.card}>
            <div className={styles.empty}>{error}</div>
          </div>
        ) : (
          <div className={styles.statsGrid}>
            {loading
              ? Array(4)
                  .fill(0)
                  .map((_, i) => (
                    <div key={i} className={styles.statCard}>
                      <div
                        className={styles.statIcon}
                        style={{ background: "var(--border-light)" }}
                      />
                      <div className={styles.statBody}>
                        <div
                          className={styles.skeleton}
                          style={{ width: 40, height: 24, marginBottom: 6 }}
                        />
                        <div className={styles.skeleton} style={{ width: 80 }} />
                      </div>
                    </div>
                  ))
              : STAT_CONFIG.map((s) => (
                  <Link key={s.key} href={s.href} className={styles.statCard}>
                    <div className={`${styles.statIcon} ${styles[s.color]}`} />
                    <div className={styles.statBody}>
                      <div className={styles.statValue}>{stats[s.key]}</div>
                      <div
                        className={styles.statLabel}
                        style={{ whiteSpace: "normal", overflow: "visible", textOverflow: "clip" }}
                      >
                        {s.label}
                      </div>
                    </div>
                  </Link>
                ))}
          </div>
        )}

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h3>Recent RMAs</h3>
            <Link href="/admin/rmas">View All</Link>
          </div>
          {recentLoading ? (
            <div className={styles.empty}>Loading…</div>
          ) : recentRmas.length === 0 ? (
            <div className={styles.empty}>No RMAs yet.</div>
          ) : (
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>RMA No.</th>
                    <th>Product</th>
                    <th>Status</th>
                    <th>Created On</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRmas.map((r) => (
                    <tr key={r.rma_number}>
                      <td data-label="RMA No.">
                        <Link href={`/admin/rmas/${r.rma_number}`} className={styles.rmaLink}>
                          {r.rma_number}
                        </Link>
                      </td>
                      <td data-label="Product">{r.product}</td>
                      <td data-label="Status">
                        <span className={`${styles.badge} ${statusClass(r.status)}`}>
                          {r.status}
                        </span>
                      </td>
                      <td data-label="Created On" style={{ color: "var(--text-muted)" }}>
                        {r.created_at}
                      </td>
                      <td data-label="Action" style={{ textAlign: "left" }}>
                        <div style={{ display: "flex", gap: "0.4rem" }}>
                          <Link href={`/admin/rmas/${r.rma_number}`} className={styles.viewBtn}>
                            View
                          </Link>
                          {r.status === "Pending Approval" && (
                            <>
                              <button
                                className={styles.viewBtn}
                                style={{ border: "1px solid var(--border)" }}
                                disabled={actingId === r.id}
                                onClick={() => handleApprove(r.id)}
                              >
                                Approve
                              </button>
                              <button
                                className={styles.viewBtn}
                                style={{ border: "1px solid var(--border)" }}
                                disabled={actingId === r.id}
                                onClick={() => handleReject(r.id)}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {r.status === "Approved" && (
                            <button
                              className={styles.viewBtn}
                              style={{ border: "1px solid var(--border)" }}
                              disabled={actingId === r.id}
                              onClick={() => handleRequestPickup(r.id)}
                            >
                              Request Pickup
                            </button>
                          )}
                          {r.needs_pickup_retry && (
                            <button
                              className={styles.viewBtn}
                              style={{ border: "1px solid var(--border)" }}
                              disabled={actingId === r.id}
                              title={r.pickup_error || undefined}
                              onClick={() =>
                                handleRetryPickup(r.id, r.inbound_shipment_id)
                              }
                            >
                              Retry Pickup
                            </button>
                          )}
                        </div>
                        {r.needs_pickup_retry && r.pickup_error && (
                          <div
                            style={{
                              fontSize: "0.72rem",
                              color: "var(--danger, #dc2626)",
                              marginTop: "0.25rem",
                              maxWidth: 280,
                            }}
                          >
                            {r.pickup_error}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
