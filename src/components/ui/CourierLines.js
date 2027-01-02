"use client";

// Courier progress under an RMA's status badge in the admin lists — one line per live
// shipment, from the API's courier_updates: { leg, text, reason, courier, problem }.
//   problem (pickup exception, undelivered, RTO, lost…) → red with ⚠, else muted grey
//   e.g. "⚠ Pickup: Pickup Exception — Incomplete Address/vendor Shifted"
export default function CourierLines({ updates }) {
  if (!updates?.length) return null;
  return (
    <div style={{ marginTop: "0.3rem", display: "flex", flexDirection: "column", gap: "0.15rem" }}>
      {updates.map((u, i) => (
        <div
          key={i}
          title={u.courier || undefined}
          style={{
            fontSize: "0.75rem",
            lineHeight: 1.35,
            color: u.problem ? "var(--status-rejected-text)" : "var(--text-muted)",
            fontWeight: u.problem ? 600 : 400,
          }}
        >
          {u.problem ? "⚠ " : ""}
          {u.leg}: {u.text}
          {u.reason ? ` — ${u.reason}` : ""}
        </div>
      ))}
    </div>
  );
}
