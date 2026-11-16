"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import { getRmaById } from "../../../components/lib/api";
import styles from "./page.module.scss";

const TABS = ["Details", "Status History", "Shipments", "Attachments"];

const REPAIR_STATUS_LABELS = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  UNREPAIRABLE: "Unrepairable",
};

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
    Paid: styles.paid,
    Unpaid: styles.unpaid,
    "In Transit": styles.inTransit,
    "Picked Up": styles.pickup,
    "Out for Delivery": styles.inTransit,
    "In Aeidth": styles.pickup,
    "Failed Delivery": styles.rejected,
    Cancelled: styles.rejected,
  };
  return map[status] || "";
}

// Attachments live on S3 (a different origin), so a plain <a download> is
// ignored by the browser — it just navigates/previews instead of saving.
// Fetching as a blob and downloading that (same-origin) is what actually forces it.
const downloadAttachment = async (att) => {
  const res = await fetch(att.url);
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = att.name;
  link.click();
  URL.revokeObjectURL(blobUrl);
};

export default function RmaDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [rma, setRma] = useState(null);
  const [tab, setTab] = useState("Details");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getRmaById(id)
      .then((res) => {
        setRma(res.data);
        setError(null);
      })
      .catch(() => setError("Couldn't load this RMA. Please try again."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading)
    return (
      <DashboardLayout>
        <div style={{ padding: "2rem", color: "var(--text-muted)" }}>
          Loading…
        </div>
      </DashboardLayout>
    );
  if (error)
    return (
      <DashboardLayout>
        <div
          style={{ padding: "2rem", color: "var(--text-muted)" }}
          role="alert"
        >
          {error}
        </div>
      </DashboardLayout>
    );
  if (!rma) return null;

  return (
    <DashboardLayout>
      <div className={styles.page}>
        {/* Top row */}
        <div className={styles.topRow}>
          <button className={styles.backBtn} onClick={() => router.back()}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back
          </button>
          <div className={styles.titleRow}>
            <h2>{rma.rma_number}</h2>
            <span className={`${styles.badge} ${statusClass(rma.status)}`}>
              {rma.status}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.card}>
          <div className={styles.tabsWrap}>
            <div className={styles.tabs}>
              {(rma.repair ? [TABS[0], "Repair", ...TABS.slice(1)] : TABS).map((t) => (
                <button
                  key={t}
                  className={`${styles.tab} ${tab === t ? styles.active : ""}`}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Details */}
          {tab === "Details" && (
            <>
              <div className={styles.detailsGrid}>
                <div className={styles.detailSection}>
                  <h4>Product Information</h4>
                  {[
                    ["Product", rma.product],
                    ["Serial Number", rma.serial_number],
                    ["Warranty Status", rma.warranty_status],
                    ["Warranty Expiry", rma.warranty_expiry || "—"],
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
              {rma.rejection_reason && (
                <div className={styles.detailSection} style={{ marginTop: "1rem" }}>
                  <h4>Rejection Reason</h4>
                  <p style={{ fontSize: "0.875rem", lineHeight: 1.5 }}>{rma.rejection_reason}</p>
                </div>
              )}
              <div className={styles.metaRow}>
                <span>
                  Created On: <strong>{rma.created_at}</strong>
                </span>
                <span>
                  Last Updated: <strong>{rma.updated_at}</strong>
                </span>
              </div>
            </>
          )}

          {/* Repair — shown once the warehouse has started working on the unit */}
          {tab === "Repair" && rma.repair && (
            <div className={styles.detailsGrid}>
              <div className={styles.detailSection}>
                <h4>Repair Status</h4>
                {[
                  ["Status", REPAIR_STATUS_LABELS[rma.repair.status] || rma.repair.status],
                  ["Technician", rma.repair.technician_name || "—"],
                  ["Started", rma.repair.started_at || "—"],
                  ["Completed", rma.repair.completed_at || "—"],
                ].map(([label, value]) => (
                  <div key={label} className={styles.detailRow}>
                    <span className={styles.label}>{label}</span>
                    <span className={styles.value}>{value}</span>
                  </div>
                ))}
              </div>
              <div className={styles.detailSection}>
                <h4>Repair Details</h4>
                {[
                  ["Diagnosis", rma.repair.diagnosis || "—"],
                  ["Parts Used", rma.repair.parts_used || "—"],
                  ["Notes", rma.repair.repair_notes || "—"],
                ].map(([label, value]) => (
                  <div key={label} className={styles.detailRow}>
                    <span className={styles.label}>{label}</span>
                    <span className={styles.value}>{value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Status History */}
          {tab === "Status History" && (
            <div className={styles.timeline}>
              {(rma.status_history || []).map((item, i) => (
                <div key={i} className={styles.timelineItem}>
                  <div className={styles.dot}>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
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

          {/* Shipments */}
          {tab === "Shipments" && (
            <>
              {!rma.shipments || rma.shipments.length === 0 ? (
                <div className={styles.empty}>No shipments yet.</div>
              ) : (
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
                        <td
                          style={{
                            fontFamily: "monospace",
                            fontSize: "0.78rem",
                          }}
                        >
                          {s.tracking}
                        </td>
                        <td>
                          <span
                            className={`${styles.badge} ${statusClass(s.status)}`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td style={{ color: "var(--text-muted)" }}>{s.eta}</td>
                        <td>
                          <Link
                            href={`/shipments?track=${s.tracking}`}
                            className={styles.linkBtn}
                          >
                            Track
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {rma.shipments && rma.shipments.length > 0 && (
                <div className={styles.cardList}>
                  {rma.shipments.map((s) => (
                    <div key={s.shipment_number} className={styles.recordCard}>
                      <div className={styles.recordCardTitle}>
                        {s.shipment_number}
                      </div>
                      <div className={styles.recordCardRow}>
                        <span className={styles.label}>Courier</span>
                        <span className={styles.value}>{s.courier}</span>
                      </div>
                      <div className={styles.recordCardRow}>
                        <span className={styles.label}>Tracking</span>
                        <span
                          className={styles.value}
                          style={{
                            fontFamily: "monospace",
                            fontSize: "0.78rem",
                          }}
                        >
                          {s.tracking}
                        </span>
                      </div>
                      <div className={styles.recordCardRow}>
                        <span className={styles.label}>Status</span>
                        <span
                          className={`${styles.badge} ${statusClass(s.status)}`}
                        >
                          {s.status}
                        </span>
                      </div>
                      <div className={styles.recordCardRow}>
                        <span className={styles.label}>ETA</span>
                        <span className={styles.value}>{s.eta}</span>
                      </div>
                      <div className={styles.recordCardActions}>
                        <Link
                          href={`/shipments?track=${s.tracking}`}
                          className={styles.linkBtn}
                        >
                          Track
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Attachments */}
          {tab === "Attachments" && (
            <>
              {!rma.attachments || rma.attachments.length === 0 ? (
                <div className={styles.empty}>No attachments.</div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>File Name</th>
                      <th>Type</th>
                      <th>Size</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rma.attachments.map((att, i) => (
                      <tr key={i}>
                        <td>{att.name}</td>
                        <td
                          style={{
                            textTransform: "uppercase",
                            fontSize: "0.75rem",
                            color: "var(--text-muted)",
                          }}
                        >
                          {att.type}
                        </td>
                        <td style={{ color: "var(--text-muted)" }}>
                          {att.size}
                        </td>
                        <td>
                          <button
                            className={styles.linkBtn}
                            onClick={() => downloadAttachment(att)}
                          >
                            Download
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {rma.attachments && rma.attachments.length > 0 && (
                <div className={styles.cardList}>
                  {rma.attachments.map((att, i) => (
                    <div key={i} className={styles.recordCard}>
                      <div className={styles.recordCardTitle}>{att.name}</div>
                      <div className={styles.recordCardRow}>
                        <span className={styles.label}>Type</span>
                        <span
                          className={styles.value}
                          style={{
                            textTransform: "uppercase",
                            fontSize: "0.75rem",
                          }}
                        >
                          {att.type}
                        </span>
                      </div>
                      <div className={styles.recordCardRow}>
                        <span className={styles.label}>Size</span>
                        <span className={styles.value}>{att.size}</span>
                      </div>
                      <div className={styles.recordCardActions}>
                        <button
                          className={styles.linkBtn}
                          onClick={() => downloadAttachment(att)}
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
