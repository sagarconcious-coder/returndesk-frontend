"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import {
  getAdminNotifications,
  markAdminNotificationsRead,
  markAdminNotificationRead,
} from "../../../components/lib/api";
import { broadcastNotificationsChanged } from "../../../components/hooks/useNotifications";
import styles from "../../notifications/page.module.scss";

function typeStyle(type) {
  const m = { approved: styles.green, pickup: styles.blue, completed: styles.green, rejected: styles.red, new: styles.blue };
  return m[type] || styles.blue;
}

function TypeIcon({ type }) {
  if (type === "approved" || type === "completed") return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
    </svg>
  );
  if (type === "pickup" || type === "new") return (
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

export default function AdminNotificationsPage() {
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getAdminNotifications()
      .then((r) => setNotifs(r.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleMarkAll = async () => {
    try { await markAdminNotificationsRead(); } catch {}
    setNotifs((n) => n.map((x) => ({ ...x, read: true })));
    broadcastNotificationsChanged();
  };

  const unread = notifs.filter((n) => !n.read).length;

  return (
    <DashboardLayout nav={ADMIN_NAV} pageTitles={ADMIN_PAGE_TITLES} logoutPath="/admin/login">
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
          ) : error ? (
            <div className={styles.empty}>{error}</div>
          ) : notifs.length === 0 ? (
            <div className={styles.empty}>No notifications.</div>
          ) : (
            <>
              {notifs.map((n) => (
                <div
                  key={n.id}
                  className={`${styles.notifItem} ${!n.read ? styles.unread : ""}`}
                  onClick={() => {
                    if (n.read) return;
                    setNotifs((prev) => prev.map((x) => x.id === n.id ? { ...x, read: true } : x));
                    broadcastNotificationsChanged(-1);
                    markAdminNotificationRead(n.id).catch(() => {});
                  }}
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
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}