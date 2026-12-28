"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import { useDialog } from "../../../components/ui/DialogProvider";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import {
  getAdminRmas,
  approveAdminRma,
  rejectAdminRma,
  retryPickupForShipment,
} from "../../../components/lib/api";
import styles from "../../rmas/page.module.scss";

const TABS = [
  { label: "All", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Approved", value: "APPROVED" },
  { label: "Rejected", value: "REJECTED" },
  { label: "Cancelled", value: "CANCELLED" },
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
  return map[status] || "";
}

export default function AdminRmasPage() {
  const { prompt } = useDialog();
  const [activeTab, setActiveTab] = useState("");
  const [rmas, setRmas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Errors from actions (approve, reject, cancel…) — shown as a banner so the list stays visible
  const [actionError, setActionError] = useState("");
  const [actingId, setActingId] = useState(null);

  const load = () => {
    setLoading(true);
    setError("");
    getAdminRmas(activeTab)
      .then((res) => setRmas(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [activeTab]);

  const handleApprove = async (id) => {
    setActingId(id);
    try {
      await approveAdminRma(id);
      load();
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
      load();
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
          <h2>RMAs</h2>
          <Link href="/admin/rmas/create" className={styles.btnPrimary}>
            + New RMA for Dealer
          </Link>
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
          ) : rmas.length === 0 ? (
            <div className={styles.empty}>No RMAs found.</div>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>RMA No.</th>
                    <th>Product</th>
                    <th>Serial Number</th>
                    <th>Contact Mobile</th>
                    <th>Status</th>
                    <th>Created On</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rmas.map((r) => (
                    <tr key={r.rma_number}>
                      <td>
                        <Link href={`/admin/rmas/${r.rma_number}`} className={styles.rmaLink}>
                          {r.rma_number}
                        </Link>
                      </td>
                      <td>{r.product}</td>
                      <td className={styles.mono}>{r.serial_number}</td>
                      <td className={styles.mono}>{r.contact_mobile || "—"}</td>
                      <td>
                        <span className={`${styles.badge} ${statusClass(r.status)}`}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ color: "var(--text-muted)" }}>{r.created_at}</td>
                      <td>
                        <div style={{ display: "flex", gap: "0.4rem" }}>
                          <Link href={`/admin/rmas/${r.rma_number}`} className={styles.viewBtn}>
                            View
                          </Link>
                          {r.status === "Pending Approval" && (
                            <>
                              <button
                                className={styles.viewBtn}
                                disabled={actingId === r.id}
                                onClick={() => handleApprove(r.id)}
                              >
                                Approve
                              </button>
                              <button
                                className={styles.viewBtn}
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
                              title="Select this dealer's approved RMAs and request one pickup"
                            >
                              Request Pickup
                            </Link>
                          )}
                          {r.needs_pickup_retry && (
                            <button
                              className={styles.viewBtn}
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

              <div className={styles.cardList}>
                {rmas.map((r) => (
                  <div key={r.rma_number} className={styles.rmaCard}>
                    <div className={styles.rmaCardTop}>
                      <Link href={`/admin/rmas/${r.rma_number}`} className={styles.rmaCardNumber}>
                        {r.rma_number}
                      </Link>
                      <span className={`${styles.badge} ${statusClass(r.status)}`}>
                        {r.status}
                      </span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Product</span>
                      <span>{r.product}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Serial No.</span>
                      <span className={styles.mono}>{r.serial_number}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Contact Mobile</span>
                      <span className={styles.mono}>{r.contact_mobile || "—"}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Created On</span>
                      <span style={{ color: "var(--text-muted)" }}>{r.created_at}</span>
                    </div>
                    <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.3rem" }}>
                      <Link href={`/admin/rmas/${r.rma_number}`} className={styles.viewBtn}>
                        View
                      </Link>
                      {r.status === "Pending Approval" && (
                        <>
                          <button
                            className={styles.viewBtn}
                            disabled={actingId === r.id}
                            onClick={() => handleApprove(r.id)}
                          >
                            Approve
                          </button>
                          <button
                            className={styles.viewBtn}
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
                          title="Select this dealer's approved RMAs and request one pickup"
                        >
                          Request Pickup
                        </Link>
                      )}
                      {r.needs_pickup_retry && (
                        <button
                          className={styles.viewBtn}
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
                          marginTop: "0.3rem",
                        }}
                      >
                        {r.pickup_error}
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
