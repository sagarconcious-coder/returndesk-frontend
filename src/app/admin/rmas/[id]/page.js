"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import DashboardLayout from "../../../../components/ui/DashboardLayout";
import StatusHistory from "../../../../components/ui/StatusHistory";
import CourierUpdate from "../../../../components/ui/CourierUpdate";
import { useDialog } from "../../../../components/ui/DialogProvider";
import RecordReplacementDialog from "../../../../components/ui/RecordReplacementDialog";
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
  recordManualReplacement,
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

// What a parcel is, for the Shipments tab
const parcelLabel = (shipment, isReplacement) =>
  shipment.direction === "INBOUND"
    ? isReplacement ? "Faulty unit (pickup)" : "Pickup"
    : isReplacement ? "Replacement" : "Return";

export default function AdminRmaDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { prompt, confirm } = useDialog();
  // Record Replacement form → { replacement_serial, courier_name, tracking_number, already_delivered } | null
  const [replacementAsk, setReplacementAsk] = useState(null);
  const askReplacement = (rmaNumber, faultySerial) =>
    new Promise((resolve) => setReplacementAsk({ rmaNumber, faultySerial, resolve }));
  const closeReplacementAsk = (result) => {
    replacementAsk?.resolve(result);
    setReplacementAsk(null);
  };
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

  // withReplacement: also send a new unit to the dealer now (asks for its serial)
  const handleRequestPickup = async (withReplacement = false) => {
    let replacementSerial;
    if (withReplacement) {
      replacementSerial = await prompt({
        title: "Pickup + send replacement",
        label: `Serial number of the new charger replacing ${rma.serial_number}`,
        placeholder: "e.g. CC5825BAGIB0100245",
        required: true,
        confirmLabel: "Request Pickup & Send",
      });
      if (replacementSerial === null) return;
    }
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      const res = await requestPickupForRma(rma.id || id, replacementSerial?.trim());
      const shipment = res?.data?.shipments?.[0];
      const replacement = res?.data?.replacementShipments?.[0];
      // NOT_SHIPPED = the courier booking (order → AWB → pickup) didn't complete
      const failures = [
        shipment?.status === "NOT_SHIPPED" && `pickup: ${shipment.pickup_error || "not scheduled"}`,
        replacement?.status === "NOT_SHIPPED" && `replacement: ${replacement.pickup_error || "not scheduled"}`,
      ].filter(Boolean);
      if (failures.length) {
        setActionError(
          `${replacement ? "Pickup and replacement" : "Pickup request"} created, but courier booking failed — ${failures.join("; ")}. Use Retry in the Shipments tab.`,
        );
      } else {
        setActionMessage(
          replacement
            ? `Pickup requested and replacement ${replacement.item_serial} sent — both booked with the courier.`
            : "Pickup requested and scheduled with the courier.",
        );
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

  // A replacement sent outside the system (outside courier, or handed over): record its
  // serial + courier so it's tracked like any other replacement
  const handleRecordManualReplacement = async () => {
    const details = await askReplacement(rma.rma_number, rma.serial_number);
    if (!details) return;
    const replacementSerial = details.replacement_serial;
    const how = details.already_delivered
      ? "It will be recorded as delivered."
      : `It will show as In Transit with ${details.courier_name}${details.tracking_number ? ` (${details.tracking_number})` : ""} — mark it Delivered from Shipments when it arrives.`;
    const ok = await confirm({
      title: `Record ${replacementSerial} as the replacement?`,
      message:
        `${replacementSerial} will be registered with ${rma.serial_number}'s warranty, and ${rma.serial_number} ` +
        `can no longer get new RMAs. ${how} This can't be undone from here.`,
      confirmLabel: "Record Replacement",
    });
    if (!ok) return;
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      await recordManualReplacement(rma.id || id, details);
      setActionMessage(`Replacement ${replacementSerial} for ${rma.serial_number} ${details.already_delivered ? "recorded as delivered" : "recorded as in transit — mark it Delivered from Shipments when it arrives"}.`);
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActing(false);
    }
  };

  // Replacement RMA whose replacement shipment was cancelled: send a unit again — the same
  // one (e.g. returned to sender) or a new serial, registered with the faulty unit's warranty
  const handleSendReplacement = async () => {
    const serial = await prompt({
      title: "Send replacement",
      label: `Serial number of the charger to send for ${rma.serial_number}`,
      placeholder: "New unit, or the one that came back",
      required: true,
      confirmLabel: "Send",
    });
    if (serial === null) return;
    setActing(true);
    setActionError("");
    setActionMessage("");
    try {
      const res = await createAdminShipment(rma.id || id, "OUTBOUND", {
        return_address_same_as_pickup: true,
        replacement_serial: serial.trim(),
      });
      if (res?.data?.status === "NOT_SHIPPED") {
        setActionError(
          `Replacement shipment created, but courier booking failed: ${res.data.pickup_error || "not scheduled"}. Use Retry Shipment in the Shipments tab.`,
        );
      } else {
        setActionMessage(`Replacement ${serial.trim()} sent — booked with the courier.`);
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
          // Replacement RMAs: the label follows the two parcels, so repairing the returned
          // faulty unit (optional, e.g. to refurbish it) is driven by the repair record itself
          const isReplacement = rma.resolution_type === "REPLACEMENT";
          const repairPending =
            rma.status === "In Aeidth, Repair Pending" || (isReplacement && rma.repair?.status === "PENDING");
          const underRepair = rma.status === "Under Repair" || (isReplacement && rma.repair?.status === "IN_PROGRESS");
          // A replacement sent outside the system can be recorded while the RMA is open and
          // nothing is on its way back to the dealer yet (mirrors recordManualReplacement)
          const canRecordReplacement =
            !["Pending Approval", "Rejected", "Cancelled", "Completed"].includes(rma.status) &&
            !(rma.shipments || []).some((s) => s.direction === "OUTBOUND" && s.raw_status !== "CANCELLED");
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
                {rma.faulty_pickup_cancelled && (
                  <div
                    style={{
                      width: "100%",
                      padding: "0.6rem 0.85rem",
                      borderRadius: "8px",
                      background: "rgba(217, 119, 6, 0.1)",
                      border: "1px solid #d97706",
                      color: "#d97706",
                      fontSize: "0.85rem",
                    }}
                  >
                    The faulty unit&apos;s pickup was cancelled, but replacement {rma.replacement_serial} was still sent.
                    Request the pickup again, or follow up with the dealer.
                  </div>
                )}
                {(rma.status === "Approved" || rma.faulty_pickup_cancelled) && (
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      className={styles.linkBtn}
                      style={{ border: "1px solid var(--border)" }}
                      disabled={acting}
                      onClick={() => handleRequestPickup(false)}
                    >
                      Request Pickup
                    </button>
                    {!isReplacement && (
                      <button
                        className={styles.linkBtn}
                        style={{ border: "1px solid var(--border)" }}
                        disabled={acting}
                        onClick={() => handleRequestPickup(true)}
                      >
                        Pickup + Send Replacement
                      </button>
                    )}
                  </div>
                )}
                {rma.status === "Replacement Not Sent" && (
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      className={styles.linkBtn}
                      style={{ border: "1px solid var(--border)" }}
                      disabled={acting}
                      onClick={handleSendReplacement}
                    >
                      Send Replacement
                    </button>
                  </div>
                )}
                {canRecordReplacement && (
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      className={styles.linkBtn}
                      style={{ border: "1px solid var(--border)" }}
                      disabled={acting}
                      onClick={handleRecordManualReplacement}
                    >
                      Record Replacement Sent
                    </button>
                  </div>
                )}
                {repairPending && (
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
                {underRepair && (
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
                            {rma.pickup_address.address_line1},{" "}
                            {rma.pickup_address.landmark && `near ${rma.pickup_address.landmark}, `}
                            {rma.pickup_address.city}, {rma.pickup_address.state} -{" "}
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
                          ["Resolution", isReplacement ? "Replacement" : "Repair"],
                          ...(isReplacement
                            ? [["Replacement Unit", `${rma.serial_number} → ${rma.replacement_serial || "not sent"}`]]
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
                        different address (and its contact mobile) the dealer entered on the RMA.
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
                          ["Dealer", rma.pickup_address.name || "—"],
                        ].map(([label, value]) => (
                          <div key={label} className={styles.detailRow}>
                            <span className={styles.label}>{label}</span>
                            <span className={styles.value}>{value}</span>
                          </div>
                        ))}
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

                {tab === "Status History" && <StatusHistory history={rma.status_history || []} styles={styles} />}

                {tab === "Shipments" &&
                  (!rma.shipments || rma.shipments.length === 0 ? (
                    <div className={styles.empty}>No shipments yet.</div>
                  ) : (
                    <>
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
                                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{parcelLabel(s, isReplacement)}</div>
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
                                <span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span>
                                <CourierUpdate shipment={s} showReason />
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
                              <span className={styles.label}>{parcelLabel(s, isReplacement)}</span>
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
                                <span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span>
                                <CourierUpdate shipment={s} showReason />
                              </div>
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
                        disabled={!underRepair || acting}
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
                        disabled={!underRepair || acting}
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
                        disabled={!underRepair || acting}
                        onChange={(e) =>
                          setRepairForm({
                            ...repairForm,
                            repair_notes: e.target.value,
                          })
                        }
                      />
                    </div>
                    {underRepair && (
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
      {replacementAsk && (
        <RecordReplacementDialog
          rmaNumber={replacementAsk.rmaNumber}
          faultySerial={replacementAsk.faultySerial}
          onCancel={() => closeReplacementAsk(null)}
          onSubmit={closeReplacementAsk}
        />
      )}
    </DashboardLayout>
  );
}
