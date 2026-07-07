"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import { getRmaById } from "../../../components/lib/api";
import styles from "./page.module.scss";

const TABS = ["Details", "Status History", "Shipments", "Invoices", "Attachments"];

const DEMO = {
  rma_number: "RMA-2024-0013",
  status: "In Progress",
  product: "Charger 7kW",
  serial_number: "CH7XW24050012",
  purchase_date: "01/02/2024",
  warranty_status: "Under Warranty",
  issue_type: "Not powering on",
  issue_description: "Charger not powering on. Light not blinking.",
  priority: "High",
  created_at: "15 May 2024, 10:30 AM",
  updated_at: "16 May 2024, 09:15 AM",
  status_history: [
    { date: "16 May 2024, 08:15 AM", status: "In Progress", description: "RMA picked up by courier", by: "System" },
    { date: "16 May 2024, 08:30 AM", status: "In Progress", description: "Pickup scheduled by admin", by: "Admin User" },
    { date: "15 May 2024, 03:30 PM", status: "Approved", description: "RMA approved", by: "Admin User" },
    { date: "15 May 2024, 10:30 AM", status: "Submitted", description: "RMA submitted by dealer", by: "Dealer User" },
  ],
  shipments: [
    { shipment_number: "Shipment-2024-0012", courier: "BlueDart Express", tracking: "BD12345678900", status: "In Transit", from: "Tech Solutions, Mumbai", to: "Aeidth Repair Center, Pune", shipped_on: "16 May 2024", eta: "17 May 2024" },
  ],
  invoices: [
    { invoice_number: "INV-2024-0007", date: "20 May 2024", amount: "₹8,450.00", status: "Paid" },
  ],
  attachments: [
    { name: "invoice.pdf", size: "120 KB", type: "pdf" },
    { name: "product_image.jpg", size: "2.4 MB", type: "image" },
    { name: "issue_video.mp4", size: "3.6 MB", type: "video" },
  ],
};

function statusClass(status) {
  const map = {
    "In Progress": styles.inProgress,
    "Approved": styles.approved,
    "Rejected": styles.rejected,
    "Under Repair": styles.underRepair,
    "Completed": styles.completed,
    "Pending Approval": styles.pendingApproval,
    "Pending Pickup": styles.pickup,
    "Paid": styles.paid,
    "Unpaid": styles.unpaid,
    "In Transit": styles.inTransit,
  };
  return map[status] || "";
}

export default function RmaDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [rma, setRma] = useState(null);
  const [tab, setTab] = useState("Details");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRmaById(id)
      .then((res) => setRma(res.data))
      .catch(() => setRma(DEMO))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <DashboardLayout><div style={{ padding: "2rem", color: "var(--text-muted)" }}>Loading…</div></DashboardLayout>;
  if (!rma) return null;

  return (
    <DashboardLayout>
      <div className={styles.page}>
        {/* Top row */}
        <div className={styles.topRow}>
          <button className={styles.backBtn} onClick={() => router.back()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
            Back
          </button>
          <div className={styles.titleRow}>
            <h2>{rma.rma_number}</h2>
            <span className={`${styles.badge} ${statusClass(rma.status)}`}>{rma.status}</span>
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.card}>
          <div className={styles.tabs}>
            {TABS.map((t) => (
              <button key={t} className={`${styles.tab} ${tab === t ? styles.active : ""}`} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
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
                    ["Priority", rma.priority],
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

          {/* Status History */}
          {tab === "Status History" && (
            <div className={styles.timeline}>
              {(rma.status_history || []).map((item, i) => (
                <div key={i} className={styles.timelineItem}>
                  <div className={styles.dot}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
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
              {(!rma.shipments || rma.shipments.length === 0) ? (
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
                        <td style={{ fontFamily: "monospace", fontSize: "0.78rem" }}>{s.tracking}</td>
                        <td><span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span></td>
                        <td style={{ color: "var(--text-muted)" }}>{s.eta}</td>
                        <td>
                          <Link href={`/shipments?track=${s.tracking}`} className={styles.linkBtn}>Track</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

          {/* Invoices */}
          {tab === "Invoices" && (
            <>
              {(!rma.invoices || rma.invoices.length === 0) ? (
                <div className={styles.empty}>No invoices yet.</div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Invoice No.</th>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rma.invoices.map((inv) => (
                      <tr key={inv.invoice_number}>
                        <td>{inv.invoice_number}</td>
                        <td style={{ color: "var(--text-muted)" }}>{inv.date}</td>
                        <td style={{ fontWeight: 600 }}>{inv.amount}</td>
                        <td><span className={`${styles.badge} ${statusClass(inv.status)}`}>{inv.status}</span></td>
                        <td>
                          <Link href={`/invoices/${inv.invoice_number}`} className={styles.linkBtn}>View</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

          {/* Attachments */}
          {tab === "Attachments" && (
            <>
              {(!rma.attachments || rma.attachments.length === 0) ? (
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
                        <td style={{ textTransform: "uppercase", fontSize: "0.75rem", color: "var(--text-muted)" }}>{att.type}</td>
                        <td style={{ color: "var(--text-muted)" }}>{att.size}</td>
                        <td><button className={styles.linkBtn}>Download</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
