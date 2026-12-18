"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import DashboardLayout from "@/components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "@/components/ui/adminNav";
import {
  getAdminDealerById,
  getAdminRmas,
  requestPickup,
  approveAdminDealer,
  rejectAdminDealer,
} from "@/components/lib/api";
import { useDialog } from "@/components/ui/DialogProvider";
import styles from "@/app/rmas/page.module.scss";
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

export default function AdminDealerDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [dealer, setDealer] = useState(null);
  const [rmas, setRmas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(new Set());
  const [requesting, setRequesting] = useState(false);
  const [pickupError, setPickupError] = useState("");
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState("");
  const { prompt, confirm } = useDialog();

  // Only approved RMAs with no pickup yet can be picked up
  const canPickup = (r) => r.status === "Approved";

  /////////////////////////////////// Approve / reject (or suspend) this dealer
  const handleApprove = async () => {
    const ok = await confirm({ title: "Approve dealer?", message: "They will be able to log in and raise RMAs." });
    if (!ok) return;
    setActing(true);
    setActionError("");
    try {
      const res = await approveAdminDealer(id);
      setDealer((d) => ({ ...d, ...res.data }));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    const suspending = dealer.status === "ACTIVE";
    const reason = await prompt({
      title: suspending ? "Suspend dealer" : "Reject dealer",
      label: "Reason",
      placeholder: "This is shown to the dealer",
      required: true,
      multiline: true,
      confirmLabel: suspending ? "Suspend" : "Reject",
      danger: true,
    });
    if (reason === null) return;
    setActing(true);
    setActionError("");
    try {
      const res = await rejectAdminDealer(id, reason);
      setDealer((d) => ({ ...d, ...res.data }));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  /////////////////////////////////// Handle Pickup Request
  const handlePickupRequest = async () => {
    setRequesting(true);
    setPickupError("");
    try {
      await requestPickup([...selected]);
      setSelected(new Set());
      const rmasRes = await getAdminRmas("", id);
      setRmas(rmasRes.data || []);
    } catch (error) {
      setPickupError(error.message);
    } finally {
      setRequesting(false);
    }
  };
  ////////////////////////////////// Toggle checkbox functionality
  // suppose prev = {"rma001","rma002"}
  const toggleSelect = (rmaId) => {
    setSelected((prev) => {
      const next = new Set(prev); // creates copy of previous
      if (next.has(rmaId)) next.delete(rmaId);
      else next.add(rmaId);
      return next;
    });
  };

  useEffect(() => {
    setLoading(true);
    setError("");
    Promise.all([getAdminDealerById(id), getAdminRmas("", id)])
      .then(([dealerRes, rmasRes]) => {
        setDealer(dealerRes.data);
        setRmas(rmasRes.data || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <DashboardLayout
        nav={ADMIN_NAV}
        pageTitles={ADMIN_PAGE_TITLES}
        fallbackTitle="Admin"
        logoutPath="/admin/login"
        nameStorageKey="adminName"
        defaultName="Admin"
      >
        <div style={{ padding: "2rem", color: "var(--text-muted)" }}>
          Loading…
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout
        nav={ADMIN_NAV}
        pageTitles={ADMIN_PAGE_TITLES}
        fallbackTitle="Admin"
        logoutPath="/admin/login"
        nameStorageKey="adminName"
        defaultName="Admin"
      >
        <div style={{ padding: "2rem", color: "var(--text-muted)" }}>
          {error}
        </div>
      </DashboardLayout>
    );
  }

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
        <div className={styles.header} style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          <h2 style={{ marginRight: "auto" }}>{dealer.full_name}</h2>
          {dealer.status !== "ACTIVE" && (
            <button
              className={styles.viewBtn}
              style={{ border: "1px solid var(--border)" }}
              disabled={acting}
              onClick={handleApprove}
            >
              {dealer.status === "REJECTED" ? "Re-approve" : "Approve"}
            </button>
          )}
          {dealer.status !== "REJECTED" && (
            <button
              className={styles.viewBtn}
              style={{ border: "1px solid var(--border)", color: "var(--status-rejected-text)" }}
              disabled={acting}
              onClick={handleReject}
            >
              {dealer.status === "ACTIVE" ? "Suspend" : "Reject"}
            </button>
          )}
        </div>
        {actionError && (
          <div role="alert" style={{ color: "var(--status-rejected-text)", marginBottom: "0.75rem" }}>
            {actionError}
          </div>
        )}

        {/* dealer info card — piece 3 goes here */}
        <div
          className={styles.card}
          style={{ padding: "1.25rem", marginBottom: "1.25rem" }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.75rem 2rem",
            }}
          >
            <div>
              <span style={{ color: "var(--text-muted)" }}>Business</span>
              <br />
              {dealer.business_name}
            </div>
            <div>
              <span style={{ color: "var(--text-muted)" }}>Email</span>
              <br />
              {dealer.email}
            </div>
            <div>
              <span style={{ color: "var(--text-muted)" }}>Mobile</span>
              <br />
              {dealer.mobile}
            </div>
            <div>
              <span style={{ color: "var(--text-muted)" }}>GST</span>
              <br />
              {dealer.gst_number || "—"}
            </div>
            <div>
              <span style={{ color: "var(--text-muted)" }}>Address</span>
              <br />
              {dealer.address_line1}, {dealer.city}, {dealer.state}{" "}
              {dealer.pincode}
            </div>
            <div>
              <span style={{ color: "var(--text-muted)" }}>Status</span>
              <br />
              {dealer.status}
            </div>
          </div>
        </div>

        {/* RMA list — piece 4 goes here */}
        <div className={styles.card}>
          {rmas.length === 0 ? (
            <div className={styles.empty}>No RMAs found for this dealer.</div>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th style={{ width: "2rem" }}></th>
                    <th>RMA No.</th>
                    <th>Product</th>
                    <th>Serial Number</th>
                    <th>Status</th>
                    <th>Created On</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rmas.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {canPickup(r) && (
                          <input
                            type="checkbox"
                            aria-label={`Select ${r.rma_number} for pickup`}
                            checked={selected.has(r.id)}
                            onChange={() => toggleSelect(r.id)}
                          />
                        )}
                      </td>
                      <td>
                        <Link
                          href={`/admin/rmas/${r.rma_number}`}
                          className={styles.rmaLink}
                        >
                          {r.rma_number}
                        </Link>
                      </td>
                      <td>{r.product}</td>
                      <td className={styles.mono}>{r.serial_number}</td>
                      <td>
                        <span
                          className={`${styles.badge} ${statusClass(r.status)}`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td style={{ color: "var(--text-muted)" }}>
                        {r.created_at}
                      </td>
                      <td>
                        <Link
                          href={`/admin/rmas/${r.rma_number}`}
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
                {rmas.map((r) => (
                  <div key={r.id} className={styles.rmaCard}>
                    {canPickup(r) && (
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.5rem",
                          marginBottom: "0.4rem",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={selected.has(r.id)}
                          onChange={() => toggleSelect(r.id)}
                        />
                        <span
                          style={{
                            fontSize: "0.78rem",
                            color: "var(--text-muted)",
                          }}
                        >
                          Select for pickup
                        </span>
                      </label>
                    )}
                    <div className={styles.rmaCardTop}>
                      <Link
                        href={`/admin/rmas/${r.rma_number}`}
                        className={styles.rmaCardNumber}
                      >
                        {r.rma_number}
                      </Link>
                      <span
                        className={`${styles.badge} ${statusClass(r.status)}`}
                      >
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
                      <span className={styles.rmaCardLabel}>Created On</span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {r.created_at}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {selected.size > 0 && (
        <div
          style={{
            position: "fixed",
            bottom: "1.5rem",
            left: "50%",
            transform: "translateX(-50%)",
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            boxShadow: "var(--shadow)",
            padding: "0.75rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
            zIndex: 50,
          }}
        >
          <span style={{ fontSize: "0.85rem" }}>
            {selected.size} RMA{selected.size > 1 ? "s" : ""} selected
          </span>
          {pickupError && (
            <span
              style={{
                color: "var(--status-rejected-text)",
                fontSize: "0.8rem",
              }}
            >
              {pickupError}
            </span>
          )}
          <button
            className={styles.viewBtn}
            style={{ border: "1px solid var(--border)" }}
            disabled={requesting}
            onClick={handlePickupRequest}
          >
            {requesting ? "Requesting…" : "Request Pickup"}
          </button>
        </div>
      )}
    </DashboardLayout>
  );
}
