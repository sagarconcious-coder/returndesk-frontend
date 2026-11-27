"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import {
  getAdminNotifications,
  markAdminNotificationsRead,
  markAdminNotificationRead,
} from "../../../components/lib/api";
import { getSocket } from "../../../components/lib/socket";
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
  const [actionError, setActionError] = useState("");

  const load = useCallback(
    () =>
      getAdminNotifications()
        .then((r) => {
          setNotifs(r.data || []);
          setError("");
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    load();
    // Live updates: refetch when the server pushes a new notification
    // (the pushed payload is the raw DB row, not the list's display shape).
    const socket = getSocket();
    socket?.on("notification:new", load);
    return () => socket?.off("notification:new", load);
  }, [load]);

  const handleMarkAll = async () => {
    setActionError("");
    try {
      await markAdminNotificationsRead();
    } catch (err) {
      setActionError(err.message || "Couldn't mark notifications as read");
      return;
    }
    setNotifs((n) => n.map((x) => ({ ...x, read: true })));
    broadcastNotificationsChanged();
  };

  const unread = notifs.filter((n) => !n.read).length;

  return (
    <DashboardLayout
      nav={ADMIN_NAV}
      pageTitles={ADMIN_PAGE_TITLES}
      fallbackTitle="Admin"
      logoutPath="/admin/login"
      nameStorageKey="adminName"
      defaultName="Admin"
    >
      <div className={styles.page}>
        <div className={styles.header}>
          <h2>Notifications {unread > 0 && `(${unread} unread)`}</h2>
          {unread > 0 && (
            <button className={styles.markAllBtn} onClick={handleMarkAll}>Mark all as read</button>
          )}
        </div>

        {actionError && (
          <p role="alert" style={{ color: "var(--status-rejected-text)", fontSize: "0.85rem" }}>
            {actionError}
          </p>
        )}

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
                    markAdminNotificationRead(n.id).catch((err) => {
                      // roll back the optimistic update so the item doesn't look read when it isn't
                      setNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: false } : x)));
                      broadcastNotificationsChanged(1);
                      setActionError(err.message || "Couldn't mark notification as read");
                    });
                  }}
                >
                  <div className={`${styles.notifDot} ${typeStyle(n.type)}`}>
                    <TypeIcon type={n.type} />
                  </div>
                  <div className={styles.notifContent}>
                    <div className={styles.notifTitle}>{n.title}</div>
                    <div className={styles.notifMsg}>{n.message}</div>
                    {n.rma_id && (
                      <Link
                        href={`/admin/rmas/${n.rma_id}`}
                        style={{ fontSize: "0.78rem", color: "var(--primary)", fontWeight: 500 }}
                      >
                        View RMA →
                      </Link>
                    )}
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