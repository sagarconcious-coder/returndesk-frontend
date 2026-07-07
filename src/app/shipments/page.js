"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import DashboardLayout from "../../components/ui/DashboardLayout";
import { getMyShipments, trackShipment } from "../../components/lib/api";
import styles from "./page.module.scss";

const DEMO_SHIPMENTS = [
  { shipment_number: "Shipment-2024-0012", rma_number: "RMA-2024-0013", courier: "BlueDart Express", tracking: "BD12345678900", status: "In Transit", shipped_on: "16 May 2024", eta: "17 May 2024" },
  { shipment_number: "Shipment-2024-0011", rma_number: "RMA-2024-0010", courier: "BlueDart Express", tracking: "BD12345678800", status: "Delivered", shipped_on: "14 May 2024", eta: "15 May 2024" },
];

const DEMO_TRACK = {
  shipment_number: "Shipment-2024-0012",
  courier: "BlueDart Express",
  tracking: "BD12345678900",
  from: "Tech Solutions, Mumbai",
  to: "Aeidth Repair Center, Pune",
  status: "In Transit",
  shipped_on: "16 May 2024",
  eta: "17 May 2024",
  milestones: [
    { label: "Pickup Scheduled", date: "16 May, 08:30 AM", done: true },
    { label: "Picked Up", date: "16 May, 09:00 AM", done: true },
    { label: "In Transit", date: "16 May, 10:00 AM", done: true },
    { label: "Out for Delivery", date: "17 May, 08:00 AM", done: false },
    { label: "Delivered", date: "17 May, 11:00 AM", done: false },
  ],
};

function ShipmentsContent() {
  const searchParams = useSearchParams();
  const initTracking = searchParams.get("track") || "";

  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [trackNum, setTrackNum] = useState(initTracking);
  const [trackResult, setTrackResult] = useState(null);
  const [tracking, setTracking] = useState(false);

  useEffect(() => {
    getMyShipments()
      .then((r) => setShipments(r.data || []))
      .catch(() => setShipments(DEMO_SHIPMENTS))
      .finally(() => setLoading(false));

    if (initTracking) doTrack(initTracking);
  }, []);

  const doTrack = async (num) => {
    setTracking(true);
    try {
      const r = await trackShipment(num);
      setTrackResult(r.data);
    } catch {
      setTrackResult(DEMO_TRACK);
    } finally {
      setTracking(false);
    }
  };

  const handleTrack = (e) => {
    e.preventDefault();
    if (trackNum.trim()) doTrack(trackNum.trim());
  };

  function statusClass(s) {
    const m = { "In Transit": styles.inTransit, "Delivered": styles.delivered, "Pending": styles.pending };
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

          {trackResult && (
            <div className={styles.trackResult}>
              <div className={styles.trackMeta}>
                {[
                  ["Shipment No.", trackResult.shipment_number],
                  ["Courier", trackResult.courier],
                  ["From", trackResult.from],
                  ["To", trackResult.to],
                  ["Status", trackResult.status],
                  ["ETA", trackResult.eta],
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
          ) : shipments.length === 0 ? (
            <div className={styles.empty}>No shipments found.</div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Shipment No.</th>
                  <th>RMA No.</th>
                  <th>Courier</th>
                  <th>Tracking</th>
                  <th>Status</th>
                  <th>ETA</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((s) => (
                  <tr key={s.shipment_number}>
                    <td>{s.shipment_number}</td>
                    <td style={{ color: "var(--primary)", fontWeight: 500 }}>{s.rma_number}</td>
                    <td>{s.courier}</td>
                    <td className={styles.mono}>{s.tracking}</td>
                    <td><span className={`${styles.badge} ${statusClass(s.status)}`}>{s.status}</span></td>
                    <td style={{ color: "var(--text-muted)" }}>{s.eta}</td>
                    <td>
                      <button className={styles.linkBtn} onClick={() => { setTrackNum(s.tracking); doTrack(s.tracking); }}>
                        Track
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
