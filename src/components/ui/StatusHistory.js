"use client";

import split from "./StatusHistory.module.scss";

// Status History in two parts. The API tags every entry with a leg:
//   TO_SERVICE_CENTER — RMA raised / approved, the dealer's unit travelling in, its repair at Aeidth
//   TO_DEALER — the repaired unit or the replacement travelling back
// Entries without a leg (an older API) count as TO_SERVICE_CENTER.
// styles: the RMA page's module (timeline / timelineItem / dot / timelineContent / tDate …)
// labels: section headings — the admin default names Aeidth; the dealer page passes
// DEALER_HISTORY_LABELS, worded from the dealer's side
const ADMIN_LABELS = {
  toServiceCenter: "Dealer → Aeidth",
  toDealer: "Aeidth → Dealer",
  emptyToDealer: "Nothing sent to the dealer yet.",
};
export const DEALER_HISTORY_LABELS = {
  toServiceCenter: "From your place to service center",
  toDealer: "From service center to your place",
  emptyToDealer: "Nothing sent back to you yet.",
};

export default function StatusHistory({ history = [], styles, labels = ADMIN_LABELS }) {
  const toServiceCenter = history.filter((h) => h.leg !== "TO_DEALER");
  const toDealer = history.filter((h) => h.leg === "TO_DEALER");

  const timeline = (items, emptyText) =>
    items.length === 0 ? (
      <div className={split.empty}>{emptyText}</div>
    ) : (
      <div className={styles.timeline}>
        {items.map((item, i) => (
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
    );

  return (
    <div className={split.split}>
      <section className={split.part}>
        <h4 className={split.heading}>{labels.toServiceCenter}</h4>
        {timeline(toServiceCenter, "No updates yet.")}
      </section>
      <section className={split.part}>
        <h4 className={split.heading}>{labels.toDealer}</h4>
        {timeline(toDealer, labels.emptyToDealer)}
      </section>
    </div>
  );
}
