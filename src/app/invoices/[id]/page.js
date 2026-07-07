"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import { getInvoiceById } from "../../../components/lib/api";
import styles from "../page.module.scss";

const DEMO = {
  invoice_number: "INV-2024-0007",
  rma_number: "RMA-2024-0013",
  date: "20 May 2024",
  payment_date: "21 May 2024",
  payment_mode: "Net Banking",
  status: "Paid",
  items: [
    { description: "Repair Labor", amount: "₹3,500.00" },
    { description: "Spare Part", amount: "₹4,300.00" },
    { description: "SGST (9%)", amount: "₹382.50" },
    { description: "CGST (9%)", amount: "₹382.50" },
  ],
  total: "₹8,450.00",
};

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getInvoiceById(id)
      .then((r) => setInvoice(r.data))
      .catch(() => setInvoice(DEMO))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <DashboardLayout><div style={{ padding: "2rem", color: "var(--text-muted)" }}>Loading…</div></DashboardLayout>;
  if (!invoice) return null;

  return (
    <DashboardLayout>
      <div className={styles.detailPage}>
        <button className={styles.backBtn} onClick={() => router.back()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Back
        </button>

        <div className={styles.invoiceCard}>
          <div className={styles.invoiceHeader}>
            <h3>{invoice.invoice_number}</h3>
            <span className={`${styles.badge} ${invoice.status === "Paid" ? styles.paid : styles.unpaid}`}>
              {invoice.status}
            </span>
          </div>

          <div className={styles.invoiceBody}>
            <div className={styles.infoSection}>
              <h4>Invoice Information</h4>
              {[
                ["Invoice No.", invoice.invoice_number],
                ["Invoice Date", invoice.date],
                ["RMA No.", invoice.rma_number],
                ["Payment Date", invoice.payment_date],
                ["Payment Mode", invoice.payment_mode],
              ].map(([label, value]) => (
                <div key={label} className={styles.infoRow}>
                  <span className={styles.label}>{label}</span>
                  <span className={styles.value}>{value}</span>
                </div>
              ))}
            </div>

            <div className={styles.infoSection}>
              <h4>Amount Summary</h4>
              {(invoice.items || []).map((item) => (
                <div key={item.description} className={styles.infoRow}>
                  <span className={styles.label}>{item.description}</span>
                  <span className={styles.value}>{item.amount}</span>
                </div>
              ))}
              <div className={styles.totalRow}>
                <span>Total Amount</span>
                <span>{invoice.total}</span>
              </div>
            </div>
          </div>

          <div style={{ padding: "1rem 1.25rem", borderTop: "1px solid var(--border-light)", display: "flex", justifyContent: "flex-end" }}>
            <button className={styles.downloadBtn}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Download PDF
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
