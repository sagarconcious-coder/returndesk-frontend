"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../components/ui/DashboardLayout";
import SearchInput from "../../components/ui/SearchInput";
import ReplacementNote from "../../components/ui/ReplacementNote";
import { getMyRmas } from "../../components/lib/api";
import styles from "./page.module.scss";

const TABS = ["All", "Pending Approval", "In Progress", "Completed", "Rejected", "Cancelled"];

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

export default function MyRmasPage() {
  const [activeTab, setActiveTab] = useState("All");
  const [search, setSearch] = useState("");
  const [rmas, setRmas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const applySearch = useCallback((text) => {
    setLoading(true);
    setSearch(text);
  }, []);

  useEffect(() => {
    // cancelled: a slow response for an older search must not replace a newer one
    let cancelled = false;
    getMyRmas(search ? `?search=${encodeURIComponent(search)}` : "")
      .then((res) => {
        if (cancelled) return;
        setError("");
        setRmas(res.data || []);
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [search]);

  const filtered =
    activeTab === "All"
      ? rmas
      : rmas.filter((r) => {
          if (activeTab === "Pending Approval") return r.status === "Pending Approval";
          if (activeTab === "Completed") return r.status === "Completed";
          if (activeTab === "Rejected") return r.status === "Rejected";
          if (activeTab === "Cancelled") return r.status === "Cancelled";
          // In Progress = approved and moving through pickup / repair / return shipping
          return !["Pending Approval", "Completed", "Rejected", "Cancelled"].includes(r.status);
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

        <SearchInput
          className={styles.formInput}
          value={search}
          onSearch={applySearch}
          placeholder="Search serial, RMA no. or tracking no.…"
        />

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
          ) : error ? (
            <div className={styles.empty}>{error}</div>
          ) : filtered.length === 0 ? (
            <div className={styles.empty}>{search ? `No RMAs match "${search}".` : "No RMAs found."}</div>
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
                      <td className={styles.mono}>
                        {rma.serial_number}
                        <ReplacementNote rma={rma} />
                      </td>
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
                      <div className={styles.mono} style={{ textAlign: "right" }}>
                        {rma.serial_number}
                        <ReplacementNote rma={rma} />
                      </div>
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
