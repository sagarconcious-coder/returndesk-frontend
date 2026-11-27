"use client";

import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import PickupRequestPanel from "../../../components/admin/PickupQueue";
import styles from "../../rmas/page.module.scss";

// Approved RMAs waiting for a courier pickup, grouped by dealer — select a
// dealer's RMAs and request one pickup for all of them.
export default function AdminPickupsPage() {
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
          <h2>Awaiting Pickup</h2>
        </div>
        <PickupRequestPanel />
      </div>
    </DashboardLayout>
  );
}
