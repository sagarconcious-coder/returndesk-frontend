"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import DashboardLayout from "../../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../../components/ui/adminNav";
import {
  getAdminRmaById,
  approveAdminRma,
  rejectAdminRma,
  requestPickupForRma,
  retryPickupForShipment,
  startAdminRepair,
} from "../../../../components/lib/api";
import styles from "../../../rmas/[id]/page.module.scss";

const TABS = ["Details", "Status History", "Shipments", "Attachments"];

function statusClass(status) {
  const map = {
    "In Progress": styles.inProgress,
    Approved: styles.approved,
    Rejected: styles.rejected,
    "Under Repair": styles.underRepair,
    "Repair Pending": styles.pendingApproval,
    Completed: styles.completed,
    "Pending Approval": styles.pendingApproval,
    "Pending Pickup": styles.pickup,
    "Pickup Scheduled": styles.pickup,
    Paid: styles.paid,
    Unpaid: styles.unpaid,
    "In Transit": styles.inTransit,
  };
  return map[status] || "";
}

export default function AdminRmaDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [rma, setRma] = useState(null);
  const [tab, setTab] = useState("Details");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [acting, setActing] = useState(false);

  const load = () => {
    setLoading(true);
    setError("");
    getAdminRmaById(id)
      .then((res) => setRma(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const handleApprove = async () => {
    setActing(true);
    try {
      await approveAdminRma(rma.id || id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    const reason = window.prompt("Reason for rejection:");
    if (reason === null) return;
    setActing(true);
    try {
      await rejectAdminRma(rma.id || id, reason);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleRequestPickup = async () => {
    setActing(true);
    try {
      await requestPickupForRma(rma.id || id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleStartRepair = async () => {
    const technician_name = window.prompt("Technician name (optional):") || undefined;
    setActing(true);
    try {
      await startAdminRepair(rma.id || id, technician_name);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleRetryPickup = async (shipmentId) => {
    setActing(true);
    try {
      await retryPickupForShipment(shipmentId);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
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
      {loading ? (
        <div style={{ padding: "2rem", color: "var(--text-muted)" }}>Loading…</div>
      ) : error ? (
        <div style={{ padding: "2rem", color: "var(--text-muted)" }}>{error}</div>
      ) : !rma ? null : (
        <div className={styles.page}>
          <div className={styles.topRow}>
            <button className={styles.backBtn} onClick={() => router.back()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              Back
            </button>
            <div className={styles.titleRow}>
              <h2>{rma.rma_number}</h2>
              <span className={`${styles.badge} ${statusClass(rma.status)}`}>{rma.status}</span>
            </div>
            {rma.status === "Pending Approval" && (
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  className={styles.linkBtn}
                  style={{ border: "1px solid var(--border)" }}
                  disabled={acting}
                  onClick={handleApprove}
                >
                  Approve
                </button>
                <button
                  className={styles.linkBtn}
                  style={{ border: "1px solid var(--border)" }}
                  disabled={acting}
                  onClick={handleReject}
                >
                  Reject
                </button>
              </div>
            )}
            {rma.status === "Approved" && (
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  className={styles.linkBtn}
                  style={{ border: "1px solid var(--border)" }}
                  disabled={acting}
                  onClick={handleRequestPickup}
                >
                  Request Pickup
                </button>
              </div>
            )}
            {rma.status === "Repair Pending" && (
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  className={styles.linkBtn}
                  style={{ border: "1px solid var(--border)" }}
                  disabled={acting}
                  onClick={handleStartRepair}
                >
                  Start Repair
                </button>
              </div>
            )}
          </div>

          <div className={styles.card}>
            <div className={styles.tabsWrap}>
              <div className={styles.tabs}>
                {TABS.map((t) => (
                  <button key={t} className={`${styles.tab} ${tab === t ? styles.active : ""}`} onClick={() => setTab(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {tab === "Details" && (
              <>
                <div className={styles.detailsGrid}>
                  <div className={styles.detailSection}>
                    <h4>Product Information</h4>
                    {[
                      ["Product", rma.product],
                      ["Serial Number", rma.serial_number],
                      ["Purchase Date", rma.purchase_date],
                      ["Warranty Status", rma.warranty_status],
                    ].map(([label, value]) => (
                      <div key={label} className={styles.detailRow}>
                        <span className={styles.label}>{label}</span>
                        <span className={styles.value}>{value}</span>
                      </div>
                    ))}
                  </div>
                  <div className={styles.detailSection}>
                    <h4>Issue Information</h4>
                    {[
                      ["Issue Type", rma.issue_type],
                      ["Description", rma.issue_description],
                    ].map(([label, value]) => (
                      <div key={label} className={styles.detailRow}>
                        <span className={styles.label}>{label}</span>
                        <span className={styles.value}>{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className={styles.metaRow}>
                  <span>Created On: <strong>{rma.created_at}</strong></span>
                  <span>Last Updated: <strong>{rma.updated_at}</strong></span>
                </div>
              </>
            )}

            {tab === "Status History" && (
              <div className={styles.timeline}>
                {(rma.status_history || []).map((item, i) => (
                  <div key={i} className={styles.timelineItem}>
                    <div className={styles.dot}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    <div className={styles.timelineContent}>
                      <div className={styles.tDate}>{item.date}</div>
                      <div className={styles.tStatus}>{item.status}</div>
                      <div className={styles.tDesc}>{item.description}</div>
                      <div className={styles.tBy}>By: {item.by}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === "Shipments" && (
              (!rma.shipments || rma.shipments.length === 0) ? (
                <div className={styles.empty}>No shipments yet.</div>
              ) : (
                <>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Shipment No.</th>
                        <th>Courier</th>
                        <th>Tracking</th>
                        <th>Status</th>
                        <th>ETA</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rma.shipments.map((s) => (
                        <tr key={s.shipment_number}>
                          <td>{s.shipment_number}</td>
                          <td>{s.courier}</td>
                          <td style={{ fontFamily: "monospace", fontSize: "0.78rem" }}>{s.tracking}</td>
                          <td><span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span></td>
                          <td style={{ color: "var(--text-muted)" }}>{s.eta}</td>
                          <td>
                            {s.needs_pickup_retry && (
                              <>
                                <button
                                  className={styles.linkBtn}
                                  style={{ border: "1px solid var(--border)" }}
                                  disabled={acting}
                                  title={s.pickup_error || undefined}
                                  onClick={() => handleRetryPickup(s.id)}
                                >
                                  Retry Pickup
                                </button>
                                {s.pickup_error && (
                                  <div
                                    style={{
                                      fontSize: "0.72rem",
                                      color: "var(--danger, #dc2626)",
                                      marginTop: "0.25rem",
                                      maxWidth: 220,
                                    }}
                                  >
                                    {s.pickup_error}
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className={styles.cardList}>
                    {rma.shipments.map((s) => (
                      <div key={s.shipment_number} className={styles.recordCard}>
                        <div className={styles.recordCardTitle}>{s.shipment_number}</div>
                        <div className={styles.recordCardRow}>
                          <span className={styles.label}>Courier</span>
                          <span className={styles.value}>{s.courier}</span>
                        </div>
                        <div className={styles.recordCardRow}>
                          <span className={styles.label}>Tracking</span>
                          <span className={styles.value} style={{ fontFamily: "monospace", fontSize: "0.78rem" }}>{s.tracking}</span>
                        </div>
                        <div className={styles.recordCardRow}>
                          <span className={styles.label}>Status</span>
                          <span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span>
                        </div>
                        <div className={styles.recordCardRow}>
                          <span className={styles.label}>ETA</span>
                          <span className={styles.value}>{s.eta}</span>
                        </div>
                        {s.needs_pickup_retry && (
                          <>
                            <button
                              className={styles.viewBtn}
                              disabled={acting}
                              onClick={() => handleRetryPickup(s.id)}
                              style={{ marginTop: "0.5rem" }}
                            >
                              Retry Pickup
                            </button>
                            {s.pickup_error && (
                              <div
                                style={{
                                  fontSize: "0.72rem",
                                  color: "var(--danger, #dc2626)",
                                  marginTop: "0.35rem",
                                }}
                              >
                                {s.pickup_error}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )
            )}

            {tab === "Attachments" && (
              (!rma.attachments || rma.attachments.length === 0) ? (
                <div className={styles.empty}>No attachments.</div>
              ) : (
                <div style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                  {rma.attachments.map((att, i) => (
                    <div key={i}>
                      <div style={{ fontSize: "0.83rem", fontWeight: 500, marginBottom: "0.5rem" }}>
                        {att.name}
                      </div>
                      {att.type === "image" && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={att.url}
                          alt={att.name}
                          style={{ maxWidth: "320px", maxHeight: "320px", borderRadius: "8px", border: "1px solid var(--border)" }}
                        />
                      )}
                      {att.type === "audio" && (
                        <audio controls src={att.url} style={{ width: "100%", maxWidth: "400px" }} />
                      )}
                      {att.type === "video" && (
                        <video controls src={att.url} style={{ maxWidth: "400px", borderRadius: "8px" }} />
                      )}
                      {att.type === "pdf" && (
                        <a href={att.url} target="_blank" rel="noopener noreferrer" className={styles.linkBtn}>
                          Open PDF
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
