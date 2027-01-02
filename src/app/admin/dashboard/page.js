"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import CourierLines from "../../../components/ui/CourierLines";
import { useDialog } from "../../../components/ui/DialogProvider";
import RecordReplacementDialog from "../../../components/ui/RecordReplacementDialog";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import {
  getAdminDashboardStats,
  getAdminRmas,
  approveAdminRma,
  rejectAdminRma,
  retryPickupForShipment,
  recordManualReplacement,
} from "../../../components/lib/api";
import styles from "../../dashboard/page.module.scss";

const STAT_CONFIG = [
  {
    key: "pendingDealers",
    label: "Pending Dealers",
    color: "gray",
    href: "/admin/dealers",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    key: "pendingRmas",
    label: "Pending RMAs",
    color: "orange",
    href: "/admin/rmas",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="12" y1="11" x2="12" y2="15" />
        <line x1="10" y1="13" x2="14" y2="13" />
      </svg>
    ),
  },
  {
    key: "activeRepairs",
    label: "Active Repairs",
    color: "blue",
    href: "/admin/repairs",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    ),
  },
  {
    key: "openShipments",
    label: "Open Shipments",
    color: "purple",
    href: "/admin/shipments",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="3" width="15" height="13" />
        <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
        <circle cx="5.5" cy="18.5" r="2.5" />
        <circle cx="18.5" cy="18.5" r="2.5" />
      </svg>
    ),
  },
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
    // replacement RMAs (a new unit sent with the pickup)
    "Replacement Pending": styles.pickup,
    "Replacement Dispatched": styles.pickup,
    "Replacement Delivered – Awaiting Faulty Unit": styles.pickup,
    "Faulty Unit Received – Replacement In Transit": styles.pickup,
    "Replacement Failed Delivery": styles.rejected,
    "Replacement Not Sent": styles.pendingApproval,
    "In Aeidth, Repair Pending": styles.pickup,
    "Failed Delivery": styles.rejected,
    Cancelled: styles.rejected,
  };
  return map[status] || styles.pending;
}

// A replacement sent outside the system can be recorded while the RMA is open and no
// replacement is on record yet ("Replacement Not Sent" = its shipment was cancelled).
// The server has the final say (e.g. a repaired unit already shipped back is refused).
const canRecordReplacement = (r) =>
  r.status === "Replacement Not Sent" ||
  (!r.replacement_serial && !["Pending Approval", "Rejected", "Cancelled", "Completed"].includes(r.status));

export default function AdminDashboardPage() {
  const { prompt, confirm } = useDialog();
  // Record Replacement form → { replacement_serial, courier_name, tracking_number, already_delivered } | null
  const [replacementAsk, setReplacementAsk] = useState(null);
  const askReplacement = (rmaNumber, faultySerial) =>
    new Promise((resolve) => setReplacementAsk({ rmaNumber, faultySerial, resolve }));
  const closeReplacementAsk = (result) => {
    replacementAsk?.resolve(result);
    setReplacementAsk(null);
  };
  const [stats, setStats] = useState(null);
  const [recentRmas, setRecentRmas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recentLoading, setRecentLoading] = useState(true);
  const [error, setError] = useState("");
  // Errors from actions (approve, reject, cancel…) — shown as a banner so the list stays visible
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actingId, setActingId] = useState(null);

  const loadStats = () => {
    getAdminDashboardStats()
      .then((res) => setStats(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  const loadRecentRmas = () => {
    // Only the 5 newest — the server would otherwise build summaries for every RMA
    getAdminRmas("", undefined, { limit: 5 })
      .then((res) => setRecentRmas(res.data || []))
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
      setActionError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (id) => {
    const reason = await prompt({
      title: "Reject RMA",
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
      await rejectAdminRma(id, reason);
      loadRecentRmas();
      loadStats();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActingId(null);
    }
  };


  // Same flow as "Record Replacement Sent" on the RMA page: the form, then a confirm
  const handleRecordReplacement = async (r) => {
    const details = await askReplacement(r.rma_number, r.serial_number);
    if (!details) return;
    const replacementSerial = details.replacement_serial;
    const how = details.already_delivered
      ? "It will be recorded as delivered."
      : `It will show as In Transit with ${details.courier_name}${details.tracking_number ? ` (${details.tracking_number})` : ""} — mark it Delivered from Shipments when it arrives.`;
    const ok = await confirm({
      title: `Record ${replacementSerial} as the replacement?`,
      message:
        `${replacementSerial} will be registered with ${r.serial_number}'s warranty, and ${r.serial_number} ` +
        `can no longer get new RMAs. ${how} This can't be undone from here.`,
      confirmLabel: "Record Replacement",
    });
    if (!ok) return;
    setActingId(r.id);
    setActionError("");
    setActionMessage("");
    try {
      await recordManualReplacement(r.id, details);
      setActionMessage(`${r.rma_number}: replacement ${replacementSerial} ${details.already_delivered ? "recorded as delivered" : "recorded as in transit — mark it Delivered from Shipments when it arrives"}.`);
      loadRecentRmas();
      loadStats();
    } catch (err) {
      setActionError(err.message);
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
          <div className={styles.greeting}>
            <h2>Admin Console</h2>
            <p>Overview of dealers, RMAs, repairs and shipments.</p>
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
        {actionMessage && (
          <div
            role="status"
            style={{ color: "var(--success, #16a34a)", margin: "0 0 0.75rem", display: "flex", gap: "0.75rem" }}
          >
            <span>{actionMessage}</span>
            <button type="button" className={styles.linkBtn} onClick={() => setActionMessage("")}>
              Dismiss
            </button>
          </div>
        )}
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
                    <div className={`${styles.statIcon} ${styles[s.color]}`}>
                      {s.icon}
                    </div>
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
            <div style={{ display: "flex", gap: "1rem" }}>
              <Link href="/admin/rmas/create">+ New RMA</Link>
              <Link href="/admin/rmas">View All</Link>
            </div>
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
                        <CourierLines updates={r.courier_updates} />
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
                            <Link
                              href="/admin/pickups"
                              className={styles.viewBtn}
                              style={{ border: "1px solid var(--border)" }}
                              title="Select this dealer's approved RMAs and request one pickup"
                            >
                              Request Pickup
                            </Link>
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
                          {canRecordReplacement(r) && (
                            <button
                              className={styles.viewBtn}
                              style={{ border: "1px solid var(--border)" }}
                              disabled={actingId === r.id}
                              title="A replacement charger was already sent outside the system — record its serial"
                              onClick={() => handleRecordReplacement(r)}
                            >
                              Record Replacement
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
      {replacementAsk && (
        <RecordReplacementDialog
          rmaNumber={replacementAsk.rmaNumber}
          faultySerial={replacementAsk.faultySerial}
          onCancel={() => closeReplacementAsk(null)}
          onSubmit={closeReplacementAsk}
        />
      )}
    </DashboardLayout>
  );
}
