"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../components/ui/DashboardLayout";
import { getDashboardStats, getRecentRmas } from "../../components/lib/api";
import styles from "./page.module.scss";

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
  return map[status] || styles.pending;
}

const STAT_ICONS = {
  total: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  ),
  inProgress: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  completed: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  rejected: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  ),
  pendingPickup: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="1" y="3" width="15" height="13" />
      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
      <circle cx="5.5" cy="18.5" r="2.5" />
      <circle cx="18.5" cy="18.5" r="2.5" />
    </svg>
  ),
  pendingApproval: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="12" y1="11" x2="12" y2="15" />
      <line x1="10" y1="13" x2="14" y2="13" />
    </svg>
  ),
};

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [recentRmas, setRecentRmas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dealerName, setDealerName] = useState("Tech Solutions");

  useEffect(() => {
    const name = localStorage.getItem("dealerName");
    if (name) setDealerName(name);

    Promise.all([getDashboardStats(), getRecentRmas()])
      .then(([s, r]) => {
        setStats(s.data);
        setRecentRmas(r.data || []);
      })
      .catch(() => {
        // fallback demo data
        setStats({
          total: 24,
          pendingApproval: 3,
          inProgress: 7,
          completed: 10,
          rejected: 2,
          pendingPickup: 5,
        });
        setRecentRmas([
          {
            rma_number: "RMA-2024-0013",
            product: "Charger 7kW",
            serial_number: "CH7XW24050012",
            status: "In Progress",
            created_at: "15 May 2024",
          },
          {
            rma_number: "RMA-2024-0012",
            product: "Charger 22kW",
            serial_number: "CH22XW24050008",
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
        ]);
      })
      .finally(() => setLoading(false));
  }, []);

  const STATS = stats
    ? [
        {
          key: "total",
          label: "Your RMAs",
          value: stats.total,
          color: "blue",
          icon: STAT_ICONS.total,
        },
        {
          key: "pendingApproval",
          label: "Pending Approval",
          value: stats.pendingApproval,
          color: "gray",
          icon: STAT_ICONS.pendingApproval,
        },
        {
          key: "inProgress",
          label: "In Progress",
          value: stats.inProgress,
          color: "orange",
          icon: STAT_ICONS.inProgress,
        },
        {
          key: "completed",
          label: "Completed",
          value: stats.completed,
          color: "green",
          icon: STAT_ICONS.completed,
        },
        {
          key: "rejected",
          label: "Rejected",
          value: stats.rejected,
          color: "red",
          icon: STAT_ICONS.rejected,
        },
        {
          key: "pendingPickup",
          label: "Pending Pickup",
          value: stats.pendingPickup,
          color: "purple",
          icon: STAT_ICONS.pendingPickup,
        },
      ]
    : [];

  return (
    <DashboardLayout>
      <div className={styles.page}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.greeting}>
            <h2>Welcome, {dealerName}</h2>
            <p>{"Here's what's happening with your RMAs."}</p>
          </div>
          <div className={styles.headerActions}>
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
        </div>

        {/* Stats */}
        <div className={styles.statsGrid}>
          {loading
            ? Array(6)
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
            : STATS.map((s) => (
                <div key={s.key} className={styles.statCard}>
                  <div className={`${styles.statIcon} ${styles[s.color]}`}>
                    {s.icon}
                  </div>
                  <div className={styles.statBody}>
                    <div className={styles.statValue}>{s.value}</div>
                    <div className={styles.statLabel}>{s.label}</div>
                  </div>
                </div>
              ))}
        </div>

        {/* Main content row */}
        <div className={styles.row}>
          {/* Recent RMAs */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Recent RMAs</h3>
              <Link href="/rmas">View All</Link>
            </div>
            {loading ? (
              <div className={styles.empty}>
                <div className={styles.skeleton} />
              </div>
            ) : recentRmas.length === 0 ? (
              <div className={styles.empty}>
                No RMAs yet. Create your first one!
              </div>
            ) : (
              <div className={styles.tableScroll}>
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
                    {recentRmas.map((rma) => (
                      <tr key={rma.rma_number}>
                        <td data-label="RMA No.">
                          <Link
                            href={`/rmas/${rma.rma_number}`}
                            className={styles.rmaLink}
                          >
                            {rma.rma_number}
                          </Link>
                        </td>
                        <td data-label="Product">{rma.product}</td>
                        <td
                          data-label="Serial Number"
                          style={{
                            fontFamily: "monospace",
                            fontSize: "0.78rem",
                          }}
                        >
                          {rma.serial_number}
                        </td>
                        <td data-label="Status">
                          <span
                            className={`${styles.badge} ${statusClass(rma.status)}`}
                          >
                            {rma.status}
                          </span>
                        </td>
                        <td
                          data-label="Created On"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {rma.created_at}
                        </td>
                        <td data-label="Action">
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
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Quick Actions</h3>
            </div>
            <div className={styles.quickActions}>
              <Link href="/rmas/create" className={styles.qaBtn}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="16" />
                  <line x1="8" y1="12" x2="16" y2="12" />
                </svg>
                Create New RMA
              </Link>
              <Link href="/shipments" className={styles.qaBtn}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="1" y="3" width="15" height="13" />
                  <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                  <circle cx="5.5" cy="18.5" r="2.5" />
                  <circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
                Track Shipment
              </Link>
              <Link href="/rmas" className={styles.qaBtn}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                View My RMAs
              </Link>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
