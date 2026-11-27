"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import DashboardLayout from "../../components/ui/DashboardLayout";
import { getMyShipments, trackShipment } from "../../components/lib/api";
import styles from "./page.module.scss";

function ShipmentsContent() {
  const searchParams = useSearchParams();
  const initTracking = searchParams.get("track") || "";

  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [trackNum, setTrackNum] = useState(initTracking);
  const [trackResult, setTrackResult] = useState(null);
  const [trackError, setTrackError] = useState("");
  const [tracking, setTracking] = useState(false);

  const doTrack = async (num) => {
    setTracking(true);
    setTrackError("");
    try {
      const r = await trackShipment(num);
      setTrackResult(r.data);
    } catch (err) {
      setTrackResult(null);
      setTrackError(err.message);
    } finally {
      setTracking(false);
    }
  };

  useEffect(() => {
    getMyShipments()
      .then((r) => setShipments(r.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));

    if (initTracking) doTrack(initTracking);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount (initial ?track= value)
  }, []);

  const handleTrack = (e) => {
    e.preventDefault();
    if (trackNum.trim()) doTrack(trackNum.trim());
  };

  function statusClass(s) {
    const m = {
      "Pending": styles.pending,
      "Pickup Scheduled": styles.pending,
      "Picked Up": styles.pickedUp,
      "In Transit": styles.inTransit,
      "Out for Delivery": styles.outForDelivery,
      "Delivered": styles.delivered,
      "Failed Delivery": styles.failed,
      "Cancelled": styles.cancelled,
    };
    return m[s] || "";
  }

  return (
    <DashboardLayout>
      <div className={styles.page}>
        <div className={styles.header}><h2>Shipments</h2></div>

        {/* Track box */}
        <div className={styles.trackBox}>
          <h3>Track Your Shipment</h3>
          <form className={styles.trackRow} onSubmit={handleTrack}>
            <input
              className={styles.trackInput}
              placeholder="Enter Tracking Number"
              value={trackNum}
              onChange={(e) => setTrackNum(e.target.value)}
            />
            <button className={styles.btnPrimary} type="submit" disabled={tracking}>
              {tracking ? "Tracking…" : "Track"}
            </button>
          </form>

          {trackError && <p className={styles.empty}>{trackError}</p>}

          {trackResult && (
            <div className={styles.trackResult}>
              <div className={styles.trackMeta}>
                {[
                  ["Shipment No.", trackResult.shipment_number],
                  ["Courier", trackResult.courier],
                  ["From", trackResult.from],
                  ["To", trackResult.to],
                  ["Status", trackResult.status],
                  ["Delivered On", trackResult.eta || "—"],
                ].map(([label, value]) => (
                  <div key={label} className={styles.metaItem}>
                    <div className={styles.metaLabel}>{label}</div>
                    <div className={styles.metaValue}>{value}</div>
                  </div>
                ))}
              </div>

              <div className={styles.progress}>
                {(trackResult.milestones || []).map((m, i) => (
                  <div
                    key={i}
                    className={`${styles.progressStep} ${m.done ? styles.done : i === trackResult.milestones.findIndex((x) => !x.done) ? styles.active : ""}`}
                  >
                    <div className={styles.pDot}>
                      {m.done && (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </div>
                    <div className={styles.pLabel}>{m.label}</div>
                    <div className={styles.pDate}>{m.date}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Shipments list */}
        <div className={styles.card}>
          <div className={styles.cardHeader}><h3>My Shipments</h3></div>
          {loading ? (
            <div className={styles.empty}>Loading…</div>
          ) : error ? (
            <div className={styles.empty}>{error}</div>
          ) : shipments.length === 0 ? (
            <div className={styles.empty}>No shipments found.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Shipment No.</th>
                  <th>RMA No.</th>
                  <th>Courier</th>
                  <th>Tracking</th>
                  <th>Status</th>
                  <th>Delivered On</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((s) => (
                  <tr key={s.shipment_number}>
                    <td>{s.shipment_number}</td>
                    <td style={{ color: "var(--primary)", fontWeight: 500 }}>{s.rma_number}</td>
                    <td>{s.courier || "—"}</td>
                    <td className={styles.mono}>{s.tracking || "—"}</td>
                    <td><span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span></td>
                    <td style={{ color: "var(--text-muted)" }}>{s.eta || "—"}</td>
                    <td>
                      {/* No tracking number until the courier is booked */}
                      {s.tracking ? (
                        <button className={styles.linkBtn} onClick={() => { setTrackNum(s.tracking); doTrack(s.tracking); }}>
                          Track
                        </button>
                      ) : (
                        <span style={{ color: "var(--text-muted)" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function ShipmentsPage() {
  return (
    <Suspense>
      <ShipmentsContent />
    </Suspense>
  );
}
