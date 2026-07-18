"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../components/ui/DashboardLayout";
import { getMyRmas } from "../../components/lib/api";
import styles from "./page.module.scss";

const TABS = ["All", "In Progress", "Completed", "Rejected"];

const DEMO = [
  {
    rma_number: "RMA-2024-0014",
    product: "Charger 7kW",
    serial_number: "CH7XW24050012",
    status: "Pending Approval",
    created_at: "16 May 2024",
  },
  {
    rma_number: "RMA-2024-0013",
    product: "Charger 7kW",
    serial_number: "CH7XW24050012",
    status: "In Progress",
    created_at: "15 May 2024",
  },
  {
    rma_number: "RMA-2024-0012",
    product: "Charger 7kW",
    serial_number: "CH7XW24050012",
    status: "Approved",
    created_at: "15 May 2024",
  },
  {
    rma_number: "RMA-2024-0011",
    product: "Charger 7kW",
    serial_number: "CH7XW24050015",
    status: "Under Repair",
    created_at: "14 May 2024",
  },
  {
    rma_number: "RMA-2024-0010",
    product: "Charger 22kW",
    serial_number: "CH22XW24040014",
    status: "Completed",
    created_at: "14 May 2024",
  },
  {
    rma_number: "RMA-2024-0009",
    product: "Charger 7kW",
    serial_number: "CH7XW24040016",
    status: "Rejected",
    created_at: "10 May 2024",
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
  };
  return map[status] || "";
}

export default function MyRmasPage() {
  const [activeTab, setActiveTab] = useState("All");
  const [rmas, setRmas] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyRmas()
      .then((res) => setRmas(res.data || []))
      .catch(() => setRmas(DEMO))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    activeTab === "All"
      ? rmas
      : rmas.filter((r) => {
          if (activeTab === "Completed")
            return r.status === "Completed" || r.status === "Approved";
          if (activeTab === "Rejected") return r.status === "Rejected";
          return (
            r.status === "In Progress" ||
            r.status === "Under Repair" ||
            r.status === "Pending Approval"
          );
        });

  return (
    <DashboardLayout>
      <div className={styles.page}>
        <div className={styles.header}>
          <h2>My RMAs</h2>
          <Link href="/rmas/create" className={styles.btnPrimary}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create New RMA
          </Link>
        </div>

        <div className={styles.tabsWrap}>
          <div className={styles.tabs}>
            {TABS.map((t) => (
              <button
                key={t}
                className={`${styles.tab} ${activeTab === t ? styles.active : ""}`}
                onClick={() => setActiveTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.card}>
          {loading ? (
            <div className={styles.empty}>Loading…</div>
          ) : filtered.length === 0 ? (
            <div className={styles.empty}>No RMAs found.</div>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>RMA No.</th>
                    <th>Product</th>
                    <th>Serial Number</th>
                    <th>Status</th>
                    <th>Created On</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((rma) => (
                    <tr key={rma.rma_number}>
                      <td>
                        <Link
                          href={`/rmas/${rma.rma_number}`}
                          className={styles.rmaLink}
                        >
                          {rma.rma_number}
                        </Link>
                      </td>
                      <td>{rma.product}</td>
                      <td className={styles.mono}>{rma.serial_number}</td>
                      <td>
                        <span
                          className={`${styles.badge} ${statusClass(rma.status)}`}
                        >
                          {rma.status}
                        </span>
                      </td>
                      <td style={{ color: "var(--text-muted)" }}>
                        {rma.created_at}
                      </td>
                      <td>
                        <Link
                          href={`/rmas/${rma.rma_number}`}
                          className={styles.viewBtn}
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={styles.cardList}>
                {filtered.map((rma) => (
                  <Link
                    key={rma.rma_number}
                    href={`/rmas/${rma.rma_number}`}
                    className={styles.rmaCard}
                  >
                    <div className={styles.rmaCardTop}>
                      <span className={styles.rmaCardNumber}>
                        {rma.rma_number}
                      </span>
                      <span
                        className={`${styles.badge} ${statusClass(rma.status)}`}
                      >
                        {rma.status}
                      </span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Product</span>
                      <span>{rma.product}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Serial No.</span>
                      <span className={styles.mono}>{rma.serial_number}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Created On</span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {rma.created_at}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
