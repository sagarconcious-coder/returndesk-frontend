"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import StatusHistory, { DEALER_HISTORY_LABELS } from "../../../components/ui/StatusHistory";
import CourierUpdate from "../../../components/ui/CourierUpdate";
import {
  getRmaById,
  cancelRma,
  uploadFile,
  addRmaAttachments,
} from "../../../components/lib/api";
import { compressImage } from "../../../components/lib/compressImage";
import { isTooLarge, tooLargeMessage, UPLOAD_LIMITS_TEXT } from "../../../components/lib/uploadLimits";
import { useDialog } from "../../../components/ui/DialogProvider";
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
    // replacement RMAs (a new unit sent with the pickup)
    "Replacement Pending": styles.pickup,
    "Replacement Dispatched": styles.inTransit,
    "Replacement Delivered – Awaiting Faulty Unit": styles.pickup,
    "Faulty Unit Received – Replacement In Transit": styles.inTransit,
    "Replacement Failed Delivery": styles.rejected,
    "Replacement Not Sent": styles.pendingApproval,
    "Failed Delivery": styles.rejected,
    Cancelled: styles.rejected,
  };
  return map[status] || "";
}

// Attachments live on the file server (a different origin), so a plain <a download> is
// ignored by the browser — it just navigates/previews instead of saving.
// Fetching as a blob and downloading that (same-origin) is what actually forces it.
// If that fetch is blocked (file server CORS) or fails, fall back to opening the file in a new tab.
const downloadAttachment = async (att) => {
  try {
    const res = await fetch(att.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = att.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revoking immediately can cancel the download in some browsers
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
  } catch {
    window.open(att.url, "_blank", "noopener,noreferrer");
  }
};


// What a parcel is, from the dealer's side
const parcelLabel = (shipment, isReplacement) =>
  shipment.direction === "INBOUND"
    ? isReplacement ? "Your faulty unit (pickup)" : "Pickup"
    : isReplacement ? "Your replacement" : "Return";

export default function RmaDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [rma, setRma] = useState(null);
  const [tab, setTab] = useState("Details");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const { prompt } = useDialog();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [dragOver, setDragOver] = useState(false);

  // Upload more files after the RMA was raised: upload each to the API → attach to the RMA.
  // Called from the file picker and from drag & drop.
  const uploadFiles = async (files) => {
    if (!files.length || uploading) return;
    setUploadError("");
    setUploadSuccess("");

    // Compress photos first so the size check runs on the smaller file
    const picked = await Promise.all(files.map(compressImage));

    const tooBig = picked.find(isTooLarge);
    if (tooBig) return setUploadError(`${tooLargeMessage(tooBig)}.`);
    if (picked.length > rma.attachments_remaining) {
      return setUploadError(
        `You can add ${rma.attachments_remaining} more file${rma.attachments_remaining === 1 ? "" : "s"} to this RMA.`,
      );
    }

    setUploading(true);
    try {
      const attachments = [];
      for (const file of picked) {
        const upload = await uploadFile(file);
        attachments.push({ file_name: file.name, key: upload.data.key, kind: "file" });
      }
      await addRmaAttachments(rma.rma_number, attachments);
      const res = await getRmaById(id);
      setRma(res.data);
      setUploadSuccess(`${attachments.length} file${attachments.length === 1 ? "" : "s"} uploaded.`);
    } catch (err) {
      setUploadError(err.message || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleAddFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = ""; // lets the same file be picked again after an error
    uploadFiles(picked);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    uploadFiles(Array.from(e.dataTransfer.files || []));
  };

  const handleCancel = async () => {
    const reason = await prompt({
      title: `Cancel ${rma.rma_number}?`,
      label: "Reason",
      placeholder: "e.g. The unit started working again",
      multiline: true,
      confirmLabel: "Cancel RMA",
      cancelLabel: "Keep RMA",
      danger: true,
    });
    if (reason === null) return;
    setCancelling(true);
    setCancelError("");
    try {
      await cancelRma(rma.rma_number, reason);
      const res = await getRmaById(id);
      setRma(res.data);
    } catch (err) {
      setCancelError(err.message);
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    getRmaById(id)
      .then((res) => {
        setRma(res.data);
        setError(null);
      })
      .catch((err) =>
        setError(
          /not found|do not own/i.test(err.message || "")
            ? "This RMA doesn't exist or isn't yours."
            : "Couldn't load this RMA. Please try again.",
        ),
      )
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
          {error}{" "}
          <Link href="/rmas" style={{ color: "var(--primary)" }}>
            Back to My RMAs
          </Link>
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
            {rma.can_cancel && (
              <button
                type="button"
                className={styles.linkBtn}
                style={{ marginLeft: "auto", border: "1px solid var(--border)", color: "var(--status-rejected-text)" }}
                disabled={cancelling}
                onClick={handleCancel}
              >
                {cancelling ? "Cancelling…" : "Cancel RMA"}
              </button>
            )}
          </div>
        </div>
        {cancelError && (
          <div role="alert" style={{ color: "var(--status-rejected-text)", margin: "0 0 0.75rem" }}>
            {cancelError}
          </div>
        )}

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
                    // a new unit was sent in place of this one (same warranty end date)
                    ...(rma.resolution_type === "REPLACEMENT"
                      ? [["Replacement Unit", rma.replacement_serial || "Being arranged"]]
                      : []),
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
              {/* Where the courier collects the charger — the dealer's profile address, or the
                  different address (and its contact mobile) entered when raising the RMA.
                  Inside the grid, so it gets the same padding as the sections above. */}
              {rma.pickup_address && (
                <div className={styles.detailSection}>
                  <h4>Pickup Address</h4>
                  {[
                    [
                      "Address",
                      [
                        rma.pickup_address.address_line1,
                        rma.pickup_address.city,
                        [rma.pickup_address.state, rma.pickup_address.pincode].filter(Boolean).join(" – "),
                      ]
                        .filter(Boolean)
                        .join(", ") || "—",
                    ],
                    ["Contact Mobile", rma.pickup_address.phone || "—"],
                    // picked on the map (RMAs raised from now on, with a different pickup address)
                    ...(rma.pickup_address.landmark ? [["Landmark", rma.pickup_address.landmark]] : []),
                    ...(rma.pickup_address.latitude != null && rma.pickup_address.longitude != null
                      ? [
                          [
                            "Location",
                            <a
                              key="map"
                              href={`https://www.google.com/maps?q=${rma.pickup_address.latitude},${rma.pickup_address.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: "var(--primary)" }}
                            >
                              Open pin in Google Maps ↗
                            </a>,
                          ],
                        ]
                      : []),
                  ].map(([label, value]) => (
                    <div key={label} className={styles.detailRow}>
                      <span className={styles.label}>{label}</span>
                      <span className={styles.value}>{value}</span>
                    </div>
                  ))}
                </div>
              )}
              {/* also inside the grid, for the card's padding */}
              {rma.cancellation_reason && (
                <div className={styles.detailSection}>
                  <h4>Cancellation Reason</h4>
                  <p style={{ fontSize: "0.875rem", lineHeight: 1.5 }}>{rma.cancellation_reason}</p>
                </div>
              )}
              {rma.rejection_reason && (
                <div className={styles.detailSection}>
                  <h4>Rejection Reason</h4>
                  <p style={{ fontSize: "0.875rem", lineHeight: 1.5 }}>{rma.rejection_reason}</p>
                </div>
              )}
              </div>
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
          {tab === "Status History" && <StatusHistory history={rma.status_history || []} styles={styles} labels={DEALER_HISTORY_LABELS} />}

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
                      <th>Item</th>
                      <th>Courier</th>
                      <th>Tracking</th>
                      <th>Status</th>
                      <th>Delivered On</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rma.shipments.map((s) => (
                      <tr key={s.shipment_number}>
                        <td>{s.shipment_number}</td>
                        <td>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                            {parcelLabel(s, rma.resolution_type === "REPLACEMENT")}
                          </div>
                          <div style={{ fontFamily: "monospace", fontSize: "0.78rem" }}>{s.item_serial || "—"}</div>
                        </td>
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
                          <CourierUpdate shipment={s} />
                        </td>
                        <td style={{ color: "var(--text-muted)" }}>{s.eta}</td>
                        <td>
                          {s.tracking ? (
                            <Link href={`/shipments?track=${encodeURIComponent(s.tracking)}`} className={styles.linkBtn}>
                              Track
                            </Link>
                          ) : (
                            <span style={{ color: "var(--text-muted)" }}>Not booked yet</span>
                          )}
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
                        <span className={styles.label}>{parcelLabel(s, rma.resolution_type === "REPLACEMENT")}</span>
                        <span className={styles.value} style={{ fontFamily: "monospace", fontSize: "0.78rem" }}>
                          {s.item_serial || "—"}
                        </span>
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
                        <div style={{ textAlign: "right" }}>
                          <span
                            className={`${styles.badge} ${statusClass(s.status)}`}
                          >
                            {s.status}
                          </span>
                          <CourierUpdate shipment={s} />
                        </div>
                      </div>
                      <div className={styles.recordCardRow}>
                        <span className={styles.label}>Delivered On</span>
                        <span className={styles.value}>{s.eta}</span>
                      </div>
                      <div className={styles.recordCardActions}>
                        {s.tracking ? (
                          <Link href={`/shipments?track=${encodeURIComponent(s.tracking)}`} className={styles.linkBtn}>
                            Track
                          </Link>
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>Not booked yet</span>
                        )}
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
              {rma.can_add_attachments && (
                <div className={styles.uploadArea}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,.pdf,.mp4,.mov"
                    hidden
                    onChange={handleAddFiles}
                  />
                  <button
                    type="button"
                    className={`${styles.uploadBox} ${dragOver ? styles.uploadBoxActive : ""}`}
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                  >
                    <span className={styles.uploadIcon} aria-hidden="true">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="17 8 12 3 7 8" />
                        <line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                    </span>
                    <span className={styles.uploadTitle}>
                      {uploading ? "Uploading…" : "Upload photos"}
                    </span>
                    <span className={styles.uploadHint}>
                      {uploading
                        ? "Please keep this page open"
                        : "Click to choose files, or drag them here"}
                    </span>
                    <span className={styles.uploadMeta}>
                      {UPLOAD_LIMITS_TEXT} · {rma.attachments_remaining} more file
                      {rma.attachments_remaining === 1 ? "" : "s"} allowed
                    </span>
                  </button>
                  {uploadError && (
                    <div role="alert" className={styles.uploadError}>
                      {uploadError}
                    </div>
                  )}
                  {uploadSuccess && (
                    <div role="status" className={styles.uploadSuccess}>
                      {uploadSuccess}
                    </div>
                  )}
                </div>
              )}
              {!rma.attachments || rma.attachments.length === 0 ? (
                !rma.can_add_attachments && <div className={styles.empty}>No attachments.</div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>File Name</th>
                      <th>Type</th>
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
