// The replacement charger's serial under the faulty one in RMA lists. Hidden when the
// replacement was cancelled ("Replacement Not Sent").
export default function ReplacementNote({ rma }) {
  if (!rma.replacement_serial || rma.status === "Replacement Not Sent") return null;
  return (
    <div style={{ marginTop: "0.2rem", fontSize: "0.72rem", color: "var(--text-muted)" }}>
      Replacement: {rma.replacement_serial}
    </div>
  );
}
