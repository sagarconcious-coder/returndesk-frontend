// The courier's latest wording under a shipment's status badge, e.g. "Courier: Out for Pickup".
// The API sends courier_update only when it says more than the status itself.
// showReason (admin pages): add the courier's reason, e.g.
//   "⚠ Courier: Pickup Exception — Incomplete Address/vendor Shifted" (red for problems)
const COURIER_PROBLEM = /exception|undelivered|\brto\b|lost|damaged|destroyed|failed/i;

export default function CourierUpdate({ shipment, showReason = false }) {
  if (!shipment.courier_update) return null;
  const reason = showReason ? shipment.courier_remark : null;
  const problem = showReason && COURIER_PROBLEM.test(shipment.courier_update);
  return (
    <div
      style={{
        marginTop: "0.25rem",
        fontSize: "0.75rem",
        color: problem ? "var(--status-rejected-text)" : "var(--text-muted)",
        fontWeight: problem ? 600 : 400,
      }}
    >
      {problem ? "⚠ " : ""}Courier: {shipment.courier_update}
      {reason ? ` — ${reason}` : ""}
    </div>
  );
}
