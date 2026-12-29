"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import {
  getAdminShipments,
  updateAdminShipment,
  cancelPickupForShipment,
} from "../../../components/lib/api";
import { useDialog } from "../../../components/ui/DialogProvider";
import styles from "../../rmas/page.module.scss";
import PickupRequestPanel from "../../../components/admin/PickupQueue";

const TABS = [
  { label: "All", value: "" },
  { label: "Not Shipped", value: "NOT_SHIPPED" },
  { label: "Pickup Scheduled", value: "SCHEDULED" },
  { label: "Picked Up", value: "PICKED_UP" },
  { label: "In Transit", value: "IN_TRANSIT" },
  { label: "Out for Delivery", value: "OUT_FOR_DELIVERY" },
  { label: "Delivered", value: "DELIVERED" },
  { label: "Failed Delivery", value: "FAILED_DELIVERY" },
  { label: "Cancelled", value: "CANCELLED" },
];

const STATUS_OPTIONS = TABS.filter((t) => t.value).map((t) => t.value);

function statusClass(status) {
  const map = {
    Pending: styles.pendingApproval,
    "Pickup Scheduled": styles.pendingApproval,
    "Picked Up": styles.pickup,
    "In Transit": styles.inProgress,
    "Out for Delivery": styles.inProgress,
    Delivered: styles.completed,
    "Failed Delivery": styles.rejected,
    Cancelled: styles.rejected,
  };
  return map[status] || "";
}

function labelFor(value) {
  const map = {
    NOT_SHIPPED: "Pending",
    SCHEDULED: "Pickup Scheduled",
    PICKED_UP: "Picked Up",
    IN_TRANSIT: "In Transit",
    OUT_FOR_DELIVERY: "Out for Delivery",
    DELIVERED: "Delivered",
    FAILED_DELIVERY: "Failed Delivery",
  };
  return map[value] || value;
}

// Mirrors the backend's SHIPMENT_TRANSITIONS state machine so the dropdown
// only offers moves the API will actually accept.
const NEXT_STATUSES = {
  NOT_SHIPPED: ["SCHEDULED", "CANCELLED"],
  SCHEDULED: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["IN_TRANSIT"],
  // DELIVERED straight from In Transit: outside couriers (e.g. a replacement sent by hand-booked
  // courier) report no "out for delivery" step — the API accepts any forward move
  IN_TRANSIT: ["OUT_FOR_DELIVERY", "DELIVERED", "FAILED_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED", "FAILED_DELIVERY"],
  FAILED_DELIVERY: ["OUT_FOR_DELIVERY"],
  DELIVERED: [],
  CANCELLED: [],
};

function EditShipmentRow({ shipment, onDone }) {
  const currentStatus =
    shipment.raw_status || STATUS_OPTIONS.find((s) => shipment.status === labelFor(s)) || "NOT_SHIPPED";
  const selectableStatuses = [
    currentStatus,
    ...(NEXT_STATUSES[currentStatus] || []).filter((s) => s !== "CANCELLED"),
  ];

  const [carrier, setCarrier] = useState(shipment.courier || "");
  const [tracking, setTracking] = useState(shipment.tracking || "");
  const [status, setStatus] = useState(currentStatus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      await updateAdminShipment(shipment.id, {
        carrier: carrier || undefined,
        tracking_number: tracking || undefined,
        status,
      });
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }}>
      <input
        placeholder="Carrier"
        value={carrier}
        onChange={(e) => setCarrier(e.target.value)}
        style={{ padding: "0.3rem 0.5rem", fontSize: "0.78rem", border: "1px solid var(--border)", borderRadius: 6, width: 110 }}
      />
      <input
        placeholder="Tracking No."
        value={tracking}
        onChange={(e) => setTracking(e.target.value)}
        style={{ padding: "0.3rem 0.5rem", fontSize: "0.78rem", border: "1px solid var(--border)", borderRadius: 6, width: 130 }}
      />
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        style={{ padding: "0.3rem 0.5rem", fontSize: "0.78rem", border: "1px solid var(--border)", borderRadius: 6 }}
      >
        {selectableStatuses.map((s) => (
          <option key={s} value={s}>{labelFor(s)}</option>
        ))}
      </select>
      <button className={styles.viewBtn} disabled={saving} onClick={handleSave}>
        {saving ? "Saving…" : "Save"}
      </button>
      {error && <span style={{ color: "var(--danger, red)", fontSize: "0.75rem" }}>{error}</span>}
    </div>
  );
}

export default function AdminShipmentsPage() {
  const [activeTab, setActiveTab] = useState("");
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Errors from actions (cancel…) — shown as a banner so the list stays visible
  const [actionError, setActionError] = useState("");
  const [showPickupPanel, setShowPickupPanel] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const { confirm } = useDialog();

  const load = () => {
    setLoading(true);
    setError("");
    getAdminShipments(activeTab)
      .then((res) => setShipments(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [activeTab]);

  // Keep the panel open so the admin can go on to the next dealer; just refresh the list below.
  const handlePickupDone = () => {
    load();
  };

  const handleEditDone = () => {
    setEditingId(null);
    load();
  };

  // Cancelling goes through its own endpoint (not the status dropdown) so the
  // Shiprocket courier order is cancelled too, not just our record.
  const handleCancelPickup = async (shipmentId) => {
    const ok = await confirm({
      title: "Cancel pickup?",
      message: "The courier order will be cancelled. You can request a new pickup for this RMA afterwards.",
      confirmLabel: "Cancel Pickup",
      cancelLabel: "Keep Pickup",
      danger: true,
    });
    if (!ok) return;
    setCancellingId(shipmentId);
    setActionError("");
    try {
      await cancelPickupForShipment(shipmentId);
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  const cancelButton = (s) =>
    s.can_cancel_pickup && (
      <button
        className={styles.viewBtn}
        style={{ color: "var(--status-rejected-text)", marginLeft: "0.4rem" }}
        disabled={cancellingId === s.id}
        onClick={() => handleCancelPickup(s.id)}
      >
        {cancellingId === s.id ? "Cancelling…" : "Cancel Pickup"}
      </button>
    );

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
          <h2>Shipments</h2>
          <button className={styles.btnPrimary} onClick={() => setShowPickupPanel((v) => !v)}>
            {showPickupPanel ? "Hide" : "Request Pickup"}
          </button>
        </div>

        {showPickupPanel && (
          <PickupRequestPanel
            onClose={() => setShowPickupPanel(false)}
            onDone={handlePickupDone}
          />
        )}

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
          ) : shipments.length === 0 ? (
            <div className={styles.empty}>No shipments found.</div>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Shipment No.</th>
                    <th>RMA No.</th>
                    <th>Dealer</th>
                    <th>Direction</th>
                    <th>Status</th>
                    <th>Update</th>
                  </tr>
                </thead>
                <tbody>
                  {shipments.map((s) => (
                    <tr key={s.shipment_number}>
                      <td>{s.shipment_number}</td>
                      <td>
                        <Link href={`/admin/rmas/${s.rma_number}`} className={styles.rmaLink}>
                          {s.rma_number}
                        </Link>
                      </td>
                      <td>{s.dealer}</td>
                      <td>{s.direction}</td>
                      <td>
                        <span className={`${styles.badge} ${statusClass(s.status)}`}>
                          {s.status}
                        </span>
                      </td>
                      <td>
                        {editingId === s.id ? (
                          <EditShipmentRow shipment={s} onDone={handleEditDone} />
                        ) : (
                          <>
                            <button className={styles.viewBtn} onClick={() => setEditingId(s.id)}>
                              Edit
                            </button>
                            {cancelButton(s)}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={styles.cardList}>
                {shipments.map((s) => (
                  <div key={s.shipment_number} className={styles.rmaCard}>
                    <div className={styles.rmaCardTop}>
                      <Link href={`/admin/rmas/${s.rma_number}`} className={styles.rmaCardNumber}>
                        {s.rma_number}
                      </Link>
                      <span className={`${styles.badge} ${statusClass(s.status)}`}>
                        {s.status}
                      </span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Dealer</span>
                      <span>{s.dealer}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Direction</span>
                      <span>{s.direction}</span>
                    </div>
                    <div style={{ marginTop: "0.4rem" }}>
                      {editingId === s.id ? (
                        <EditShipmentRow shipment={s} onDone={handleEditDone} />
                      ) : (
                        <>
                          <button className={styles.viewBtn} onClick={() => setEditingId(s.id)}>
                            Edit
                          </button>
                          {cancelButton(s)}
                        </>
                      )}
                    </div>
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
