"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import DashboardLayout from "../../../../components/ui/DashboardLayout";
import { useDialog } from "../../../../components/ui/DialogProvider";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../../components/ui/adminNav";
import {
  getAdminRmaById,
  approveAdminRma,
  rejectAdminRma,
  requestPickupForRma,
  retryPickupForShipment,
  retryOutboundShipment,
  cancelPickupForShipment,
  startAdminRepair,
  updateAdminRepair,
  completeAdminRepair,
  markAdminRepairUnrepairable,
  createAdminShipment,
} from "../../../../components/lib/api";
import styles from "../../../rmas/[id]/page.module.scss";
import { ADDRESS_INPUT_PROPS, PINCODE_INPUT_PROPS, addressProblems } from "../../../../components/lib/address";
import { StateSelect, CityOptions, PincodeHint } from "../../../../components/ui/AddressFields";
import usePincodeAutofill from "../../../../components/hooks/usePincodeAutofill";

const BASE_TABS = ["Details", "Status History", "Shipments", "Attachments"];

function statusClass(status) {
  const map = {
    "In Progress": styles.inProgress,
    Approved: styles.approved,
    Rejected: styles.rejected,
    "Under Repair": styles.underRepair,
    "In Aeidth, Repair Pending": styles.pendingApproval,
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

export default function AdminRmaDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { prompt, confirm } = useDialog();
  const [rma, setRma] = useState(null);
  const [tab, setTab] = useState("Details");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [acting, setActing] = useState(false);
  const [repairSaved, setRepairSaved] = useState(false);
  const [repairForm, setRepairForm] = useState({
    diagnosis: "",
    parts_used: "",
    repair_notes: "",
  });
  const [showShipBack, setShowShipBack] = useState(false);
  const [returnAddressMode, setReturnAddressMode] = useState("same");
  const [returnAddressForm, setReturnAddressForm] = useState({
    return_address_line1: "",
    return_address_city: "",
    return_address_state: "",
    return_address_pincode: "",
  });
  const pincodeLookup = usePincodeAutofill({
    getCity: () => returnAddressForm.return_address_city,
    onFill: ({ state, city }) =>
      setReturnAddressForm((f) => ({
        ...f,
        return_address_state: state,
        ...(city !== undefined && { return_address_city: city }),
      })),
  });

  const load = () => {
    setLoading(true);
    setError("");
    getAdminRmaById(id)
      .then((res) => {
        setRma(res.data);
        if (res.data?.repair) {
          setRepairForm({
            diagnosis: res.data.repair.diagnosis || "",
            parts_used: res.data.repair.parts_used || "",
            repair_notes: res.data.repair.repair_notes || "",
          });
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const handleApprove = async () => {
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      await approveAdminRma(rma.id || id);
      setActionMessage("RMA approved.");
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    const reason = await prompt({
      title: "Reject RMA",
      label: "Reason for rejection",
      placeholder: "e.g. Physical damage is not covered under warranty",
      required: true,
      multiline: true,
      confirmLabel: "Reject",
      danger: true,
    });
    if (reason === null) return;
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      await rejectAdminRma(rma.id || id, reason);
      setActionMessage("RMA rejected.");
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleRequestPickup = async () => {
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      const res = await requestPickupForRma(rma.id || id);
      const shipment = res?.data?.shipments?.[0];
      // NOT_SHIPPED = the courier booking (order → AWB → pickup) didn't complete
      if (shipment && shipment.status === "NOT_SHIPPED") {
        setActionError(
          `Pickup request created, but courier booking failed: ${shipment.pickup_error || "pickup not scheduled"}. Use Retry Pickup in the Shipments tab.`,
        );
      } else {
        setActionMessage("Pickup requested and scheduled with the courier.");
      }
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleStartRepair = async () => {
    const name = await prompt({
      title: "Start repair",
      label: "Technician name",
      placeholder: "Who is working on this unit?",
      confirmLabel: "Start Repair",
    });
    if (name === null) return;
    const technician_name = name || undefined;
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      await startAdminRepair(rma.id || id, technician_name);
      setActionMessage("Repair started.");
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleSaveRepairProgress = async () => {
    setActing(true);
    setRepairSaved(false);
    setActionError("");
    try {
      const res = await updateAdminRepair(rma.id || id, repairForm);
      const saved = res?.data;
      const persisted =
        !!saved &&
        saved.diagnosis === repairForm.diagnosis &&
        saved.parts_used === repairForm.parts_used &&
        saved.repair_notes === repairForm.repair_notes;
      if (!persisted) {
        setActionError("Save did not persist — server returned different values than submitted.");
      } else {
        setRepairSaved(true);
        setTimeout(() => setRepairSaved(false), 3000);
      }
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleCompleteRepair = async () => {
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      await completeAdminRepair(rma.id || id, repairForm.repair_notes || undefined);
      setActionMessage("Repair marked completed.");
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleMarkUnrepairable = async () => {
    const ok = await confirm({
      title: "Mark as unrepairable?",
      message: "This cannot be undone. The dealer will be notified.",
      confirmLabel: "Mark Unrepairable",
      danger: true,
    });
    if (!ok) return;
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      await markAdminRepairUnrepairable(rma.id || id, repairForm.repair_notes || undefined);
      setActionMessage("Repair marked unrepairable.");
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  //////////////////////////////////////////////////////////////////////////////// Function to ship back the rma
  const handleShipBack = async () => {
    setActionError("");
    setActionMessage("");
    if (returnAddressMode === "manual") {
      const { return_address_line1, return_address_city, return_address_state, return_address_pincode } =
        returnAddressForm;
      const problems = addressProblems({
        address_line1: return_address_line1,
        city: return_address_city,
        state: return_address_state,
        pincode: return_address_pincode,
      });
      if (problems.length) {
        setActionError(problems.join(". ") + ".");
        return;
      }
    }
    setActing(true);
    try {
      const payload =
        returnAddressMode === "same"
          ? { return_address_same_as_pickup: true }
          : { return_address_same_as_pickup: false, ...returnAddressForm };
      const res = await createAdminShipment(rma.id || id, "OUTBOUND", payload);
      if (!res?.data?.id) {
        setActionError("Shipment was not created — no shipment returned by server.");
      } else if (res.data.status === "NOT_SHIPPED") {
        setActionError(
          `Shipment record created, but courier booking failed: ${res.data.pickup_error || "pickup not scheduled"}. Use Retry Shipment in the Shipments tab.`,
        );
        setShowShipBack(false);
      } else {
        setActionMessage("Shipment created and pickup scheduled — the courier will collect it from the warehouse.");
        setShowShipBack(false);
      }
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  const handleCancelPickup = async (shipmentId) => {
    const ok = await confirm({
      title: "Cancel pickup?",
      message: "The courier order will be cancelled. You can request a new pickup for this RMA afterwards.",
      confirmLabel: "Cancel Pickup",
      cancelLabel: "Keep Pickup",
      danger: true,
    });
    if (!ok) return;
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      await cancelPickupForShipment(shipmentId);
      setActionMessage("Pickup cancelled.");
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  /////////////////////////////////////////////////////////////////////////////////////////////////////
  const handleRetryPickup = async (shipmentId, direction) => {
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      if (direction === "OUTBOUND") {
        await retryOutboundShipment(shipmentId);
      } else {
        await retryPickupForShipment(shipmentId);
      }
      setActionMessage("Retried successfully.");
      load();
    } catch (err) {
      setActionError(err.message);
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
        (() => {
          const TABS = rma.repair ? [BASE_TABS[0], "Repair", ...BASE_TABS.slice(1)] : BASE_TABS;
          return (
            <div className={styles.page}>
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
                  <span className={`${styles.badge} ${statusClass(rma.status)}`}>{rma.status}</span>
                </div>
                {actionError && (
                  <div
                    style={{
                      width: "100%",
                      padding: "0.6rem 0.85rem",
                      borderRadius: "8px",
                      background: "rgba(220, 38, 38, 0.1)",
                      border: "1px solid var(--danger, #dc2626)",
                      color: "var(--danger, #dc2626)",
                      fontSize: "0.85rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                    }}
                  >
                    <span>{actionError}</span>
                    <button
                      onClick={() => setActionError("")}
                      style={{
                        background: "none",
                        border: "none",
                        color: "inherit",
                        cursor: "pointer",
                        fontSize: "1rem",
                        lineHeight: 1,
                      }}
                      aria-label="Dismiss"
                    >
                      ×
                    </button>
                  </div>
                )}
                {actionMessage && (
                  <div
                    style={{
                      width: "100%",
                      padding: "0.6rem 0.85rem",
                      borderRadius: "8px",
                      background: "rgba(22, 163, 74, 0.1)",
                      border: "1px solid var(--success, #16a34a)",
                      color: "var(--success, #16a34a)",
                      fontSize: "0.85rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                    }}
                  >
                    <span>{actionMessage}</span>
                    <button
                      onClick={() => setActionMessage("")}
                      style={{
                        background: "none",
                        border: "none",
                        color: "inherit",
                        cursor: "pointer",
                        fontSize: "1rem",
                        lineHeight: 1,
                      }}
                      aria-label="Dismiss"
                    >
                      ×
                    </button>
                  </div>
                )}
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
                {rma.status === "In Aeidth, Repair Pending" && (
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
                {rma.status === "Under Repair" && (
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      className={styles.linkBtn}
                      style={{ border: "1px solid var(--border)" }}
                      disabled={acting}
                      onClick={handleCompleteRepair}
                    >
                      Mark Completed
                    </button>
                    <button
                      className={styles.linkBtn}
                      style={{ border: "1px solid var(--border)" }}
                      disabled={acting}
                      onClick={handleMarkUnrepairable}
                    >
                      Mark Unrepairable
                    </button>
                  </div>
                )}
                {rma.status === "In Progress" &&
                  !showShipBack &&
                  // hide once a (non-cancelled) return shipment exists — a second one would be refused
                  !(rma.shipments || []).some((s) => s.direction === "OUTBOUND" && s.raw_status !== "CANCELLED") && (
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      className={styles.linkBtn}
                      style={{ border: "1px solid var(--border)" }}
                      disabled={acting}
                      onClick={() => setShowShipBack(true)}
                    >
                      Ship Back
                    </button>
                  </div>
                )}
              </div>

              {rma.status === "In Progress" && showShipBack && (
                <div className={styles.card} style={{ padding: "1.25rem", marginBottom: "1rem" }}>
                  <h4 style={{ marginBottom: "0.75rem" }}>Ship repaired item back to dealer</h4>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.6rem",
                      marginBottom: "0.75rem",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        gap: "0.5rem",
                        alignItems: "flex-start",
                      }}
                    >
                      <input
                        type="radio"
                        checked={returnAddressMode === "same"}
                        onChange={() => setReturnAddressMode("same")}
                      />
                      <span>
                        Same address it came from
                        {rma.pickup_address && (
                          <div
                            style={{
                              fontSize: "0.8rem",
                              color: "var(--text-muted)",
                              marginTop: "0.2rem",
                            }}
                          >
                            {rma.pickup_address.address_line1}, {rma.pickup_address.city}, {rma.pickup_address.state} -{" "}
                            {rma.pickup_address.pincode}
                          </div>
                        )}
                      </span>
                    </label>
                    <label
                      style={{
                        display: "flex",
                        gap: "0.5rem",
                        alignItems: "center",
                      }}
                    >
                      <input
                        type="radio"
                        checked={returnAddressMode === "manual"}
                        onChange={() => setReturnAddressMode("manual")}
                      />
                      <span>Enter a different address</span>
                    </label>
                  </div>

                  {returnAddressMode === "manual" && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.5rem",
                        maxWidth: 420,
                        marginBottom: "0.75rem",
                      }}
                    >
                      <input
                        placeholder="Address line 1"
                        value={returnAddressForm.return_address_line1}
                        {...ADDRESS_INPUT_PROPS}
                        onChange={(e) =>
                          setReturnAddressForm({
                            ...returnAddressForm,
                            return_address_line1: e.target.value,
                          })
                        }
                        style={{
                          padding: "0.5rem",
                          borderRadius: "6px",
                          border: "1px solid var(--border)",
                          background: "var(--surface)",
                          color: "inherit",
                        }}
                      />
                      <div>
                        <input
                          placeholder="Pincode"
                          value={returnAddressForm.return_address_pincode}
                          {...PINCODE_INPUT_PROPS}
                          onChange={(e) => {
                            setReturnAddressForm({
                              ...returnAddressForm,
                              return_address_pincode: e.target.value,
                            });
                            pincodeLookup.onPincodeChange(e.target.value);
                          }}
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "0.5rem",
                            borderRadius: "6px",
                            border: "1px solid var(--border)",
                            background: "var(--surface)",
                            color: "inherit",
                          }}
                        />
                        <PincodeHint status={pincodeLookup.status} />
                      </div>
                      <input
                        placeholder="City"
                        list="return-city-options"
                        value={returnAddressForm.return_address_city}
                        onChange={(e) =>
                          setReturnAddressForm({
                            ...returnAddressForm,
                            return_address_city: e.target.value,
                          })
                        }
                        style={{
                          padding: "0.5rem",
                          borderRadius: "6px",
                          border: "1px solid var(--border)",
                          background: "var(--surface)",
                          color: "inherit",
                        }}
                      />
                      <CityOptions id="return-city-options" areas={pincodeLookup.areas} />
                      <StateSelect
                        value={returnAddressForm.return_address_state}
                        onChange={(e) =>
                          setReturnAddressForm({
                            ...returnAddressForm,
                            return_address_state: e.target.value,
                          })
                        }
                        style={{
                          padding: "0.5rem",
                          borderRadius: "6px",
                          border: "1px solid var(--border)",
                          background: "var(--surface)",
                          color: "inherit",
                        }}
                      />
                    </div>
                  )}

                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      className={styles.linkBtn}
                      style={{ border: "1px solid var(--border)" }}
                      disabled={acting}
                      onClick={handleShipBack}
                    >
                      {acting ? "Shipping…" : "Confirm & Ship"}
                    </button>
                    <button
                      className={styles.linkBtn}
                      style={{ border: "1px solid var(--border)" }}
                      disabled={acting}
                      onClick={() => setShowShipBack(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className={styles.card}>
                <div className={styles.tabsWrap}>
                  <div className={styles.tabs}>
                    {TABS.map((t) => (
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

                {tab === "Details" && (
                  <>
                    <div className={styles.detailsGrid}>
                      <div className={styles.detailSection}>
                        <h4>Product Information</h4>
                        {[
                          ["Product", rma.product],
                          ["Serial Number", rma.serial_number],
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
                      <span>
                        Created On: <strong>{rma.created_at}</strong>
                      </span>
                      <span>
                        Last Updated: <strong>{rma.updated_at}</strong>
                      </span>
                    </div>
                  </>
                )}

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

                {tab === "Shipments" &&
                  (!rma.shipments || rma.shipments.length === 0 ? (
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
                            <th>Delivered On</th>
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
                                <span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span>
                              </td>
                              <td style={{ color: "var(--text-muted)" }}>{s.eta}</td>
                              <td>
                                {s.needs_pickup_retry && (
                                  <>
                                    <button
                                      className={styles.linkBtn}
                                      style={{
                                        border: "1px solid var(--border)",
                                      }}
                                      disabled={acting}
                                      title={s.pickup_error || undefined}
                                      onClick={() => handleRetryPickup(s.id, s.direction)}
                                    >
                                      {s.direction === "OUTBOUND" ? "Retry Shipment" : "Retry Pickup"}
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
                                {s.can_cancel_pickup && (
                                  <button
                                    className={styles.linkBtn}
                                    style={{
                                      border: "1px solid var(--border)",
                                      color: "var(--status-rejected-text)",
                                      marginTop: s.needs_pickup_retry ? "0.35rem" : 0,
                                    }}
                                    disabled={acting}
                                    onClick={() => handleCancelPickup(s.id)}
                                  >
                                    Cancel Pickup
                                  </button>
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
                              <span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span>
                            </div>
                            <div className={styles.recordCardRow}>
                              <span className={styles.label}>Delivered On</span>
                              <span className={styles.value}>{s.eta}</span>
                            </div>
                            {s.needs_pickup_retry && (
                              <>
                                <button
                                  className={styles.viewBtn}
                                  disabled={acting}
                                  onClick={() => handleRetryPickup(s.id, s.direction)}
                                  style={{ marginTop: "0.5rem" }}
                                >
                                  {s.direction === "OUTBOUND" ? "Retry Shipment" : "Retry Pickup"}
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
                            {s.can_cancel_pickup && (
                              <button
                                className={styles.viewBtn}
                                disabled={acting}
                                onClick={() => handleCancelPickup(s.id)}
                                style={{ marginTop: "0.5rem", color: "var(--status-rejected-text)" }}
                              >
                                Cancel Pickup
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  ))}

                {tab === "Repair" && rma.repair && (
                  <div
                    style={{
                      padding: "1.25rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "1rem",
                      maxWidth: 480,
                    }}
                  >
                    <div className={styles.metaRow}>
                      <span>
                        Technician: <strong>{rma.repair.technician_name || "—"}</strong>
                      </span>
                      <span>
                        Started: <strong>{rma.repair.started_at || "—"}</strong>
                      </span>
                    </div>
                    <div>
                      <label className={styles.label} style={{ display: "block", marginBottom: "0.35rem" }}>
                        Diagnosis
                      </label>
                      <textarea
                        rows={3}
                        style={{
                          width: "100%",
                          padding: "0.5rem",
                          borderRadius: "6px",
                          border: "1px solid var(--border)",
                          background: "var(--surface)",
                          color: "inherit",
                        }}
                        value={repairForm.diagnosis}
                        disabled={rma.status !== "Under Repair" || acting}
                        onChange={(e) =>
                          setRepairForm({
                            ...repairForm,
                            diagnosis: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={styles.label} style={{ display: "block", marginBottom: "0.35rem" }}>
                        Parts Used
                      </label>
                      <textarea
                        rows={2}
                        style={{
                          width: "100%",
                          padding: "0.5rem",
                          borderRadius: "6px",
                          border: "1px solid var(--border)",
                          background: "var(--surface)",
                          color: "inherit",
                        }}
                        value={repairForm.parts_used}
                        disabled={rma.status !== "Under Repair" || acting}
                        onChange={(e) =>
                          setRepairForm({
                            ...repairForm,
                            parts_used: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={styles.label} style={{ display: "block", marginBottom: "0.35rem" }}>
                        Repair Notes
                      </label>
                      <textarea
                        rows={3}
                        style={{
                          width: "100%",
                          padding: "0.5rem",
                          borderRadius: "6px",
                          border: "1px solid var(--border)",
                          background: "var(--surface)",
                          color: "inherit",
                        }}
                        value={repairForm.repair_notes}
                        disabled={rma.status !== "Under Repair" || acting}
                        onChange={(e) =>
                          setRepairForm({
                            ...repairForm,
                            repair_notes: e.target.value,
                          })
                        }
                      />
                    </div>
                    {rma.status === "Under Repair" && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.75rem",
                        }}
                      >
                        <button
                          className={styles.linkBtn}
                          style={{ border: "1px solid var(--border)" }}
                          disabled={acting}
                          onClick={handleSaveRepairProgress}
                        >
                          {acting ? "Saving…" : "Save Progress"}
                        </button>
                        {repairSaved && (
                          <span
                            style={{
                              fontSize: "0.8rem",
                              color: "var(--success, #16a34a)",
                            }}
                          >
                            Saved
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {tab === "Attachments" &&
                  (!rma.attachments || rma.attachments.length === 0 ? (
                    <div className={styles.empty}>No attachments.</div>
                  ) : (
                    <div
                      style={{
                        padding: "1.25rem",
                        display: "flex",
                        flexDirection: "column",
                        gap: "1.25rem",
                      }}
                    >
                      {rma.attachments.map((att, i) => (
                        <div key={i}>
                          <div
                            style={{
                              fontSize: "0.83rem",
                              fontWeight: 500,
                              marginBottom: "0.5rem",
                            }}
                          >
                            {att.name}
                          </div>
                          {att.type === "image" && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={att.url}
                              alt={att.name}
                              style={{
                                maxWidth: "320px",
                                maxHeight: "320px",
                                borderRadius: "8px",
                                border: "1px solid var(--border)",
                              }}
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
                  ))}
              </div>
            </div>
          );
        })()
      )}
    </DashboardLayout>
  );
}
