"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import {
  getAdminShipments,
  getAdminRmas,
  requestPickup,
  updateAdminShipment,
  cancelPickupForShipment,
} from "../../../components/lib/api";
import { useDialog } from "../../../components/ui/DialogProvider";
import styles from "../../rmas/page.module.scss";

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

function PickupRequestPanel({ onClose, onDone }) {
  const [rmas, setRmas] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getAdminRmas("APPROVED")
      .then((res) => setRmas(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const toggle = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async () => {
    if (selected.length === 0) return;
    setSubmitting(true);
    setError("");
    try {
      await requestPickup(selected);
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.card} style={{ marginBottom: "1rem" }}>
      <div style={{ padding: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ fontSize: "0.95rem" }}>Request Pickup — Select Approved RMAs</h3>
        <button className={styles.viewBtn} onClick={onClose}>Close</button>
      </div>

      {loading ? (
        <div className={styles.empty}>Loading…</div>
      ) : error ? (
        <div className={styles.empty}>{error}</div>
      ) : rmas.length === 0 ? (
        <div className={styles.empty}>No approved RMAs awaiting pickup.</div>
      ) : (
        <>
          <div style={{ padding: "0 1rem 1rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {rmas.map((r) => (
              <label
                key={r.id}
                style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "0.85rem" }}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(r.id)}
                  onChange={() => toggle(r.id)}
                />
                <span style={{ fontWeight: 600 }}>{r.rma_number}</span>
                <span style={{ color: "var(--text-muted)" }}>{r.product}</span>
              </label>
            ))}
          </div>
          <div style={{ padding: "0 1rem 1rem" }}>
            <button
              className={styles.btnPrimary}
              disabled={selected.length === 0 || submitting}
              onClick={handleSubmit}
            >
              {submitting ? "Requesting…" : `Request Pickup (${selected.length})`}
            </button>
          </div>
        </>
      )}
    </div>
  );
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
  IN_TRANSIT: ["OUT_FOR_DELIVERY", "FAILED_DELIVERY"],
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

  const handlePickupDone = () => {
    setShowPickupPanel(false);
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
    setError("");
    try {
      await cancelPickupForShipment(shipmentId);
      load();
    } catch (err) {
      setError(err.message);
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
