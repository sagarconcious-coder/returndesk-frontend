"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getPickupQueue, requestPickup } from "../lib/api";
import styles from "../../app/rmas/page.module.scss";

// One dealer's approved RMAs awaiting pickup. Selection is per dealer, so a
// single pickup request can never mix dealers (the backend rejects that).
function DealerPickupGroup({ group, onRequested }) {
  const { dealer, rmas } = group;
  const [selected, setSelected] = useState(() => new Set(rmas.map((r) => r.id)));
  // rma id → replacement serial, for RMAs getting a new unit sent with the pickup
  const [replacements, setReplacements] = useState({});
  const [open, setOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const allSelected = selected.size === rmas.length;
  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rmas.map((r) => r.id)));
  const toggleReplacement = (id) =>
    setReplacements((prev) => {
      const next = { ...prev };
      if (id in next) delete next[id];
      else next[id] = "";
      return next;
    });

  const handleSubmit = async () => {
    if (selected.size === 0) return;
    const ids = [...selected];
    const missing = rmas.find((r) => selected.has(r.id) && r.id in replacements && !replacements[r.id].trim());
    if (missing) {
      setError(`Enter the replacement serial for ${missing.rma_number}, or untick "Send replacement".`);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      // plain id = pickup only (repair); { rma_id, replacement_serial } = also send a new unit
      const entries = ids.map((id) =>
        id in replacements ? { rma_id: id, replacement_serial: replacements[id].trim() } : id,
      );
      const res = await requestPickup(entries);
      const failed = [
        ...(res.data?.shipments || []).filter((s) => s.status === "NOT_SHIPPED"),
        ...(res.data?.replacementShipments || [])
          .filter((s) => s.status === "NOT_SHIPPED")
          .map((s) => ({ ...s, pickup_error: `replacement ${s.item_serial}: ${s.pickup_error || "not scheduled"}` })),
      ];
      const replacementCount = (res.data?.replacementShipments || []).length;
      setSubmitting(false);
      onRequested({
        dealerName: dealer.business_name || dealer.name,
        count: selected.size,
        replacementCount,
        failed: failed.map((s) => s.pickup_error || "Pickup not scheduled"),
      });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const dealerLine = [dealer.name !== dealer.business_name ? dealer.name : null, dealer.mobile, dealer.city, dealer.pincode]
    .filter(Boolean)
    .join(" · ");

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.75rem",
          flexWrap: "wrap",
          padding: "0.75rem 1rem",
          background: "var(--surface-2)",
        }}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", color: "inherit" }}
          aria-expanded={open}
        >
          <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>
            {open ? "▾" : "▸"} {dealer.business_name || dealer.name}{" "}
            <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>({rmas.length})</span>
          </div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 2 }}>{dealerLine}</div>
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <Link href={`/admin/dealers/${dealer.id}`} className={styles.viewBtn}>
            Dealer
          </Link>
          <button
            className={styles.btnPrimary}
            disabled={selected.size === 0 || submitting}
            onClick={handleSubmit}
          >
            {submitting ? "Requesting…" : `Request Pickup (${selected.size})`}
          </button>
        </div>
      </div>

      {open && (
        <div style={{ padding: "0.6rem 1rem 0.9rem", display: "flex", flexDirection: "column", gap: "0.45rem" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            <input type="checkbox" checked={allSelected} onChange={toggleAll} />
            Select all
          </label>
          {rmas.map((r) => (
            <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "0.85rem", flexWrap: "wrap" }}>
                <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                <Link href={`/admin/rmas/${r.rma_number}`} className={styles.rmaLink} style={{ fontWeight: 600 }}>
                  {r.rma_number}
                </Link>
                <span>{r.product}</span>
                <span className={styles.mono} style={{ color: "var(--text-muted)" }}>{r.serial_number}</span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  {r.pickup_same_as_profile ? "Pickup: profile address" : `Pickup: ${r.pickup_address}`}
                </span>
              </label>
              {selected.has(r.id) && (
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", paddingLeft: "1.6rem", fontSize: "0.8rem" }}>
                  {r.resolution_type === "REPLACEMENT" ? (
                    // the first pickup was cancelled — its replacement was already sent
                    <span style={{ color: "var(--text-muted)" }}>Replacement already sent — this re-requests the pickup only</span>
                  ) : (
                    <>
                      <label style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                        <input type="checkbox" checked={r.id in replacements} onChange={() => toggleReplacement(r.id)} />
                        Send replacement
                      </label>
                      {r.id in replacements && (
                        <input
                          className={styles.mono}
                          placeholder="Replacement serial no."
                          value={replacements[r.id]}
                          maxLength={100}
                          autoFocus
                          onChange={(e) => setReplacements((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          style={{
                            padding: "0.3rem 0.5rem",
                            borderRadius: 6,
                            border: "1px solid var(--border)",
                            background: "var(--surface)",
                            color: "inherit",
                            minWidth: 200,
                          }}
                        />
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
          {error && <div style={{ color: "var(--danger, #dc2626)", fontSize: "0.8rem" }}>{error}</div>}
        </div>
      )}
    </div>
  );
}

// Approved RMAs that still need a pickup, one group per dealer.
// Used on /admin/pickups (full page) and inside the Shipments page.
export default function PickupRequestPanel({ onClose, onDone }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null); // { text, failed: [] }
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getPickupQueue()
      .then((res) => !cancelled && setGroups(res.data || []))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleRequested = ({ dealerName, count, replacementCount, failed }) => {
    setNotice({
      text:
        `Pickup requested for ${count} RMA${count > 1 ? "s" : ""} of ${dealerName}` +
        (replacementCount ? `, with ${replacementCount} replacement${replacementCount > 1 ? "s" : ""} sent.` : "."),
      failed,
    });
    setLoading(true);
    setReloadKey((k) => k + 1);
    onDone?.();
  };

  const total = groups.reduce((n, g) => n + g.rmas.length, 0);

  return (
    <div className={styles.card} style={{ marginBottom: "1rem" }}>
      <div style={{ padding: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div>
          <h3 style={{ fontSize: "0.95rem" }}>Request Pickup — Approved RMAs by Dealer</h3>
          {!loading && !error && total > 0 && (
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: 2 }}>
              {total} RMA{total > 1 ? "s" : ""} from {groups.length} dealer{groups.length > 1 ? "s" : ""} awaiting pickup
            </div>
          )}
        </div>
        {onClose && (
          <button className={styles.viewBtn} onClick={onClose}>Close</button>
        )}
      </div>

      {notice && (
        <div style={{ margin: "0 1rem 0.75rem", fontSize: "0.82rem" }}>
          <div style={{ color: "var(--status-completed-text, #15803d)" }}>{notice.text}</div>
          {notice.failed.length > 0 && (
            <div style={{ color: "var(--danger, #dc2626)", marginTop: 4 }}>
              Courier booking failed for {notice.failed.length}: {[...new Set(notice.failed)].join("; ")} — use
              Retry Pickup / Retry Shipment on the RMA page.
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className={styles.empty}>Loading…</div>
      ) : error ? (
        <div className={styles.empty}>{error}</div>
      ) : groups.length === 0 ? (
        <div className={styles.empty}>No approved RMAs awaiting pickup.</div>
      ) : (
        <div style={{ padding: "0 1rem 1rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {groups.map((g) => (
            // Keyed by the RMAs too: after a partial request the group remounts with a fresh selection
            <DealerPickupGroup
              key={`${g.dealer.id}:${g.rmas.map((r) => r.id).join(",")}`}
              group={g}
              onRequested={handleRequested}
            />
          ))}
        </div>
      )}
    </div>
  );
}

