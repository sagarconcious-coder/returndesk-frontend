"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Dialog.module.scss";

// Form for "Record Replacement": a replacement charger sent outside the system.
//   Sent with an outside courier → courier name (required) + tracking no. (optional);
//     recorded as In Transit, marked Delivered later from the Shipments page.
//   Already delivered (handed over) → recorded as Delivered now.
// onSubmit({ replacement_serial, courier_name, tracking_number, already_delivered })
export default function RecordReplacementDialog({ rmaNumber, faultySerial, onCancel, onSubmit }) {
  const [serial, setSerial] = useState("");
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const [delivered, setDelivered] = useState(false);
  const [error, setError] = useState("");
  const serialRef = useRef(null);

  useEffect(() => {
    serialRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const submit = (e) => {
    e.preventDefault();
    const replacement_serial = serial.trim().toUpperCase();
    if (!replacement_serial) return setError("Replacement serial is required");
    if (!delivered && !courier.trim()) return setError("Courier name is required (or tick “Already delivered”)");
    onSubmit({
      replacement_serial,
      courier_name: courier.trim() || undefined,
      tracking_number: tracking.trim() || undefined,
      already_delivered: delivered,
    });
  };

  return (
    <div className={styles.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="record-replacement-title" onSubmit={submit}>
        <h3 id="record-replacement-title" className={styles.title}>
          Record replacement{rmaNumber ? ` for ${rmaNumber}` : ""}
        </h3>
        <p className={styles.message}>
          A charger sent in place of {faultySerial} outside the courier booking here.
        </p>

        <label className={styles.field}>
          <span>Replacement serial *</span>
          <input
            ref={serialRef}
            className={styles.input}
            placeholder="e.g. CC5825BAGIB0100245"
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
          />
        </label>

        <label className={styles.field} style={{ flexDirection: "row", alignItems: "center", gap: "0.5rem" }}>
          <input type="checkbox" checked={delivered} onChange={(e) => setDelivered(e.target.checked)} />
          <span>Already delivered (handed over in person)</span>
        </label>

        <label className={styles.field}>
          <span>Courier name {delivered ? "(optional)" : "*"}</span>
          <input
            className={styles.input}
            placeholder="e.g. DTDC, Trackon, bus parcel"
            value={courier}
            onChange={(e) => setCourier(e.target.value)}
            maxLength={100}
          />
        </label>

        <label className={styles.field}>
          <span>Tracking / docket no. (optional)</span>
          <input
            className={styles.input}
            placeholder="So the dealer can track it"
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            maxLength={100}
          />
        </label>

        {!delivered && (
          <p className={styles.message}>
            It will show as In Transit. When the dealer receives it, mark it Delivered from the Shipments page.
          </p>
        )}
        {error && <span className={styles.error}>{error}</span>}

        <div className={styles.actions}>
          <button type="button" className={styles.btnSecondary} onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className={styles.btnPrimary}>
            Continue
          </button>
        </div>
      </form>
    </div>
  );
}
