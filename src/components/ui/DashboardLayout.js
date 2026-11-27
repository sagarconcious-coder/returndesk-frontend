"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "./ThemeProvider";
import Sidebar from "./Sidebar";
import { getAdminRole } from "../hooks/useAuth";
import { useNotifications } from "../hooks/useNotifications";
import styles from "./DashboardLayout.module.scss";

const DEALER_PAGE_TITLES = {
  "/dashboard": "Dashboard",
  "/rmas": "My RMAs",
  "/rmas/create": "Create RMA",
  "/shipments": "Shipments",
  "/notifications": "Notifications",
  "/profile": "Profile",
};

export default function DashboardLayout({
  children,
  nav,
  logoutPath = "/login",
  pageTitles = DEALER_PAGE_TITLES,
  fallbackTitle = "Portal",
  nameStorageKey = "dealerName",
  defaultName = "Dealer",
}) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [dealerName, setDealerName] = useState(defaultName);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const { unreadCount } = useNotifications();

  useEffect(() => {
    const name = localStorage.getItem(nameStorageKey);
    if (name) setDealerName(name);
    // Profile page broadcasts this after saving a new name
    const onNameChanged = (e) => e.detail && setDealerName(e.detail);
    window.addEventListener("profile:name-changed", onNameChanged);
    return () => window.removeEventListener("profile:name-changed", onNameChanged);
  }, [nameStorageKey]);

  useEffect(() => {
    setIsSuperAdmin(getAdminRole() === "super_admin");
  }, []);

  const visibleNav = nav
    ? nav
        .map((section) => ({
          ...section,
          items: section.items.filter((item) => !item.superAdminOnly || isSuperAdmin),
        }))
        .filter((section) => section.items.length > 0)
    : nav;

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const title =
    pageTitles[pathname] ||
    (pathname.startsWith("/rmas/") || pathname.startsWith("/admin/rmas/")
      ? "RMA Details"
      : pathname.startsWith("/admin/dealers/")
        ? "Dealer Details"
        : fallbackTitle);

  const initials = dealerName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className={styles.shell}>
      <Sidebar
        notifCount={unreadCount}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        {...(visibleNav ? { nav: visibleNav } : {})}
        logoutPath={logoutPath}
      />
      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              className={styles.menuBtn}
              onClick={() => setSidebarOpen(true)}
              title="Open menu"
              aria-label="Open menu"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <span className={styles.pageTitle}>{title}</span>
          </div>
          <div className={styles.topbarRight}>
            <button
              className={styles.themeBtn}
              onClick={toggleTheme}
              title="Toggle theme"
            >
              {theme === "light" ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              )}
            </button>
            <div className={styles.dealerChip}>
              <div className={styles.avatar}>{initials}</div>
              <span className={styles.dealerName}>{dealerName}</span>
            </div>
          </div>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
