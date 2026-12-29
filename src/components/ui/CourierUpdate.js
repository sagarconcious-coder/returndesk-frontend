// The courier's latest wording under a shipment's status badge, e.g. "Courier: Out for Pickup".
// The API sends courier_update only when it says more than the status itself.
export default function CourierUpdate({ shipment }) {
  if (!shipment.courier_update) return null;
  return (
    <div style={{ marginTop: "0.25rem", fontSize: "0.75rem", color: "var(--text-muted)" }}>
      Courier: {shipment.courier_update}
    </div>
  );
}
