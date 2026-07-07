"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../components/ui/DashboardLayout";
import { getMyInvoices } from "../../components/lib/api";
import styles from "./page.module.scss";

const DEMO = [
  { invoice_number: "INV-2024-0007", rma_number: "RMA-2024-0013", date: "20 May 2024", amount: "₹8,450.00", status: "Paid", payment_date: "21 May 2024" },
  { invoice_number: "INV-2024-0006", rma_number: "RMA-2024-0010", date: "15 May 2024", amount: "₹3,200.00", status: "Paid", payment_date: "16 May 2024" },
  { invoice_number: "INV-2024-0005", rma_number: "RMA-2024-0008", date: "10 May 2024", amount: "₹1,500.00", status: "Unpaid", payment_date: "—" },
];

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyInvoices()
      .then((r) => setInvoices(r.data || []))
      .catch(() => setInvoices(DEMO))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout>
      <div className={styles.page}>
        <div className={styles.header}><h2>Invoices</h2></div>
        <div className={styles.card}>
          <div className={styles.cardHeader}><h3>All Invoices</h3></div>
          {loading ? (
            <div className={styles.empty}>Loading…</div>
          ) : invoices.length === 0 ? (
            <div className={styles.empty}>No invoices found.</div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Invoice No.</th>
                  <th>RMA No.</th>
                  <th>Invoice Date</th>
                  <th>Total Amount</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.invoice_number}>
                    <td>{inv.invoice_number}</td>
                    <td style={{ color: "var(--primary)", fontWeight: 500 }}>{inv.rma_number}</td>
                    <td style={{ color: "var(--text-muted)" }}>{inv.date}</td>
                    <td className={styles.amount}>{inv.amount}</td>
                    <td>
                      <span className={`${styles.badge} ${inv.status === "Paid" ? styles.paid : styles.unpaid}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td>
                      <Link href={`/invoices/${inv.invoice_number}`} className={styles.linkBtn}>
                        View
                      </Link>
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
