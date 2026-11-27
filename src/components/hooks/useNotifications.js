import { useEffect, useState } from "react";
import { getAdminRole } from "./useAuth";
import { getSocket } from "../lib/socket";
import { getNotifications, getAdminNotifications } from "../lib/api";

// Other components (e.g. the notifications pages) dispatch this on the
// window after marking notifications read, so the badge count — which
// lives in DashboardLayout, outside those pages — can stay in sync.
export const NOTIFICATIONS_CHANGED_EVENT = "notifications:changed";

export const broadcastNotificationsChanged = (delta) => {
  window.dispatchEvent(
    new CustomEvent(NOTIFICATIONS_CHANGED_EVENT, { detail: { delta } }),
  );
};

export const useNotifications = () => {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    // getAdminRole() returns the token's role claim — "dealer" for dealers, so check the value
    const role = getAdminRole();
    const isAdmin = role === "admin" || role === "super_admin";
    const fetchNotifications = isAdmin ? getAdminNotifications : getNotifications;

    fetchNotifications()
      .then((r) => setUnreadCount((r.data || []).filter((n) => !n.read).length))
      .catch(() => {});

    const socket = getSocket();
    const handleNew = () => setUnreadCount((c) => c + 1);
    socket?.on("notification:new", handleNew);

    const handleChanged = (e) => {
      const { delta } = e.detail;
      setUnreadCount((c) => Math.max(0, delta === undefined ? 0 : c + delta));
    };
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handleChanged);

    return () => {
      socket?.off("notification:new", handleNew);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, handleChanged);
    };
  }, []);

  return { unreadCount, setUnreadCount };
};
