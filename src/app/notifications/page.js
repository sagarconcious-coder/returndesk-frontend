"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "../../components/ui/DashboardLayout";
import { getNotifications, markNotificationsRead } from "../../components/lib/api";
import styles from "./page.module.scss";

const DEMO = [
  { id: 1, title: "RMA-2024-0013 approved", message: "Your RMA has been approved and is being processed.", time: "20 May 2024, 02:00 PM", type: "approved", read: false },
  { id: 2, title: "Pickup scheduled for RMA-2024-0013", message: "Courier will pick up your device on 16 May 2024.", time: "14 May 2024, 08:30 AM", type: "pickup", read: false },
  { id: 3, title: "RMA-2024-0010 repair completed", message: "Your device has been repaired and is being shipped back.", time: "17 May 2024, 10:45 AM", type: "completed", read: true },
];

function typeStyle(type) {
  const m = { approved: styles.green, pickup: styles.blue, completed: styles.green, rejected: styles.red };
  return m[type] || styles.blue;
}

function TypeIcon({ type }) {
  if (type === "approved" || type === "completed") return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
    </svg>
  );
  if (type === "pickup") return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
      <circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
    </svg>
  );
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  );
}

export default function NotificationsPage() {
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getNotifications()
      .then((r) => setNotifs(r.data || []))
      .catch(() => setNotifs(DEMO))
      .finally(() => setLoading(false));
  }, []);

  const handleMarkAll = async () => {
    try { await markNotificationsRead(); } catch {}
    setNotifs((n) => n.map((x) => ({ ...x, read: true })));
  };

  const unread = notifs.filter((n) => !n.read).length;

  return (
    <DashboardLayout notifCount={unread}>
      <div className={styles.page}>
        <div className={styles.header}>
          <h2>Notifications {unread > 0 && `(${unread} unread)`}</h2>
          {unread > 0 && (
            <button className={styles.markAllBtn} onClick={handleMarkAll}>Mark all as read</button>
          )}
        </div>

        <div className={styles.card}>
          {loading ? (
            <div className={styles.empty}>Loading…</div>
          ) : notifs.length === 0 ? (
            <div className={styles.empty}>No notifications.</div>
          ) : (
            <>
              {notifs.map((n) => (
                <div
                  key={n.id}
                  className={`${styles.notifItem} ${!n.read ? styles.unread : ""}`}
                  onClick={() => setNotifs((prev) => prev.map((x) => x.id === n.id ? { ...x, read: true } : x))}
                >
                  <div className={`${styles.notifDot} ${typeStyle(n.type)}`}>
                    <TypeIcon type={n.type} />
                  </div>
                  <div className={styles.notifContent}>
                    <div className={styles.notifTitle}>{n.title}</div>
                    <div className={styles.notifMsg}>{n.message}</div>
                    <div className={styles.notifTime}>{n.time}</div>
                  </div>
                  {!n.read && <div className={styles.unreadBadge} />}
                </div>
              ))}
              <div className={styles.viewMore}>
                <button>View All Notifications</button>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
