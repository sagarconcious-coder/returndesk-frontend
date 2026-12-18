"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../components/ui/adminNav";
import { useDialog } from "../../../components/ui/DialogProvider";
import {
  getAdminProducts,
  registerAdminProduct,
  registerAdminProductsBulk,
  updateAdminProduct,
  deleteAdminProduct,
} from "../../../components/lib/api";
import styles from "../../rmas/page.module.scss";

const PAGE_SIZE = 50;
const MAX_BULK = 500;

const DISPATCH_MODES = [
  { label: "FTP / PTL", value: "FTP_PTL" },
  { label: "Courier", value: "COURIER" },
  { label: "Cargo", value: "CARGO" },
];

const FIELDS = [
  "serial_number",
  "product_name",
  "warranty_months",
  "invoice_number",
  "invoice_date",
  "invoice_location",
  "grn_date",
  "grn_location",
  "dispatch_mode",
  "courier_name",
  "tracking_number",
  "weight_kg",
  "length_cm",
  "breadth_cm",
  "height_cm",
];

const EMPTY_FORM = Object.fromEntries(FIELDS.map((f) => [f, f === "warranty_months" ? "36" : ""]));

// CSV header aliases → API field names
const HEADER_ALIASES = {
  serial: "serial_number",
  serial_no: "serial_number",
  serial_number: "serial_number",
  sn: "serial_number",
  product: "product_name",
  product_name: "product_name",
  model: "product_name",
  warranty: "warranty_months",
  warranty_months: "warranty_months",
  invoice: "invoice_number",
  invoice_no: "invoice_number",
  invoice_number: "invoice_number",
  invoice_date: "invoice_date",
  invoice_location: "invoice_location",
  grn_date: "grn_date",
  grn_location: "grn_location",
  dispatch_mode: "dispatch_mode",
  courier: "courier_name",
  courier_name: "courier_name",
  tracking: "tracking_number",
  tracking_no: "tracking_number",
  tracking_number: "tracking_number",
  weight: "weight_kg",
  weight_kg: "weight_kg",
  length: "length_cm",
  length_cm: "length_cm",
  breadth: "breadth_cm",
  breadth_cm: "breadth_cm",
  width: "breadth_cm",
  height: "height_cm",
  height_cm: "height_cm",
};

const CSV_TEMPLATE =
  "serial_number,product_name,warranty_months,invoice_number,invoice_date,invoice_location,grn_date,grn_location,dispatch_mode,courier_name,tracking_number,weight_kg,length_cm,breadth_cm,height_cm\n" +
  "CH7XW24050012,Charger 48V 10A,36,INV-1001,2025-01-10,Delhi,2025-01-14,Gurugram WH,COURIER,BlueDart,BD123456,1.2,25,20,12\n";

const today = () => new Date().toISOString().split("T")[0];

// DATE columns arrive as "YYYY-MM-DD"; format without letting the browser timezone shift the day
const formatDate = (value) =>
  value
    ? new Date(`${String(value).slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC" })
    : "—";

// "Replaced by …" / "Replacement for …" — the faulty unit ↔ replacement link from a replacement RMA
function ReplacementLink({ product }) {
  const link = product.replaced_by
    ? { text: "Replaced by", ...product.replaced_by }
    : product.replacement_for
      ? { text: "Replacement for", ...product.replacement_for }
      : null;
  if (!link) return null;
  return (
    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: 2, fontFamily: "inherit" }}>
      {link.text} <span className={styles.mono}>{link.serial_number}</span> ·{" "}
      <Link href={`/admin/rmas/${link.rma_number}`} className={styles.rmaLink}>
        {link.rma_number}
      </Link>
    </div>
  );
}

function warrantyClass(status) {
  if (status === "Under Warranty") return styles.approved;
  if (status === "Out of Warranty") return styles.rejected;
  return styles.pendingApproval;
}

// Minimal CSV parser: handles quoted fields, escaped quotes ("") and CRLF.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

function csvToProducts(text) {
  const rows = parseCsv(text.replace(/^﻿/, "")); // strip Excel's BOM
  if (rows.length < 2) throw new Error("The CSV needs a header row and at least one product row.");
  const headers = rows[0].map((h) => HEADER_ALIASES[h.trim().toLowerCase().replace(/[\s.-]+/g, "_")] || null);
  if (!headers.includes("serial_number")) throw new Error("The CSV must have a serial_number column.");
  return rows.slice(1).map((r) => {
    const product = {};
    headers.forEach((key, i) => {
      if (key && r[i] !== undefined && r[i].trim() !== "") product[key] = r[i].trim();
    });
    return product;
  });
}

// Drops empty strings so the API applies its own defaults (e.g. warranty_months = 36)
const cleanPayload = (data) => {
  const payload = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== "" && v !== null && v !== undefined));
  if (payload.warranty_months) payload.warranty_months = Number(payload.warranty_months);
  return payload;
};

function Field({ label, required, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem" }}>
      <span style={{ color: "var(--text-muted)" }}>
        {label}
        {required && " *"}
      </span>
      {children}
    </label>
  );
}

// Shared by register, edit and bulk (bulk hides the serial field — serials come from the list / CSV)
function ProductFields({ form, onChange, showSerial = true, requireAll = true }) {
  const set = (key) => (e) => onChange(key, e.target.value);
  const req = requireAll;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "0.75rem" }}>
      {showSerial && (
        <Field label="Serial Number" required>
          <input className={styles.formInput} value={form.serial_number} onChange={set("serial_number")} required />
        </Field>
      )}
      <Field label="Product Name" required={req}>
        <input className={styles.formInput} value={form.product_name} onChange={set("product_name")} required={req} />
      </Field>
      <Field label="Warranty (months)" required={req}>
        <input
          className={styles.formInput}
          type="number"
          min="1"
          max="120"
          step="1"
          value={form.warranty_months}
          onChange={set("warranty_months")}
          required={req}
        />
      </Field>
      <Field label="Invoice Number" required={req}>
        <input
          className={styles.formInput}
          value={form.invoice_number}
          onChange={set("invoice_number")}
          required={req}
        />
      </Field>
      <Field label="Invoice Date" required={req}>
        <input
          className={styles.formInput}
          type="date"
          max={today()}
          value={form.invoice_date}
          onChange={set("invoice_date")}
          required={req}
        />
      </Field>
      <Field label="Invoice Location">
        <input className={styles.formInput} value={form.invoice_location} onChange={set("invoice_location")} />
      </Field>
      <Field label="GRN Date (warranty starts)">
        <input
          className={styles.formInput}
          type="date"
          min={form.invoice_date || undefined}
          max={today()}
          value={form.grn_date}
          onChange={set("grn_date")}
        />
      </Field>
      <Field label="GRN Location">
        <input className={styles.formInput} value={form.grn_location} onChange={set("grn_location")} />
      </Field>
      <Field label="Dispatch Mode">
        <select className={styles.formInput} value={form.dispatch_mode} onChange={set("dispatch_mode")}>
          <option value="">—</option>
          {DISPATCH_MODES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Courier Name">
        <input className={styles.formInput} value={form.courier_name} onChange={set("courier_name")} />
      </Field>
      <Field label="Tracking Number">
        <input className={styles.formInput} value={form.tracking_number} onChange={set("tracking_number")} />
      </Field>
      {/* Packed parcel size — sent to the courier when this unit is picked up / shipped back.
          Leave empty to use the default size configured on the server. */}
      {[
        ["weight_kg", "Packed Weight (kg)", "0.01", "100"],
        ["length_cm", "Box Length (cm)", "0.1", "300"],
        ["breadth_cm", "Box Breadth (cm)", "0.1", "300"],
        ["height_cm", "Box Height (cm)", "0.1", "300"],
      ].map(([key, label, step, max]) => (
        <Field key={key} label={label}>
          <input
            className={styles.formInput}
            type="number"
            min={step}
            max={max}
            step={step}
            value={form[key]}
            onChange={set(key)}
            placeholder="Default"
          />
        </Field>
      ))}
    </div>
  );
}

const errorText = { color: "var(--status-rejected-text)", fontSize: "0.85rem" };
const successText = { color: "var(--status-approved-text)", fontSize: "0.85rem" };

/////////////////////////////////////////////////////////////////////////// Single register
function RegisterPanel({ onSaved }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const onChange = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (form.grn_date && form.invoice_date && form.grn_date < form.invoice_date) {
      setError("GRN date cannot be before invoice date");
      return;
    }
    setSaving(true);
    try {
      const res = await registerAdminProduct(cleanPayload(form));
      setMessage(`Registered ${res.data?.serial_number || form.serial_number}`);
      // Keep invoice / GRN / dispatch details — the next serial is usually from the same invoice
      setForm((f) => ({ ...f, serial_number: "" }));
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.card} style={{ padding: "1.25rem" }}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <ProductFields form={form} onChange={onChange} />
        {!form.grn_date && (
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Without a GRN date, dealers can&apos;t raise an RMA for this serial — warranty starts at GRN. You can add it
            later with Edit.
          </p>
        )}
        {error && <p style={errorText}>{error}</p>}
        {message && <p style={successText}>{message}</p>}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className={styles.btnPrimary} type="submit" disabled={saving}>
            {saving ? "Registering…" : "Register"}
          </button>
          <button type="button" className={styles.viewBtn} onClick={() => setForm(EMPTY_FORM)}>
            Clear
          </button>
        </div>
      </form>
    </div>
  );
}

/////////////////////////////////////////////////////////////////////////// Bulk import
function BulkPanel({ onSaved }) {
  const [shared, setShared] = useState({ ...EMPTY_FORM, serial_number: undefined });
  const [serialsText, setSerialsText] = useState("");
  const [csvRows, setCsvRows] = useState([]);
  const [csvName, setCsvName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [rowErrors, setRowErrors] = useState([]);
  const [message, setMessage] = useState("");
  const fileRef = useRef(null);

  const onChange = (key, value) => setShared((f) => ({ ...f, [key]: value }));

  // Pasted serials use the shared details; CSV rows use their own values, falling back to the shared ones.
  const products = useMemo(() => {
    const sharedClean = cleanPayload({ ...shared, serial_number: "" });
    const pasted = serialsText
      .split(/[\n,;\t]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((serial_number) => ({ ...sharedClean, serial_number }));
    const fromCsv = csvRows.map((row) => ({ ...sharedClean, ...cleanPayload(row) }));
    return [...pasted, ...fromCsv];
  }, [shared, serialsText, csvRows]);

  const handleCsv = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setRowErrors([]);
    try {
      const rows = csvToProducts(await file.text());
      setCsvRows(rows);
      setCsvName(`${file.name} — ${rows.length} row${rows.length === 1 ? "" : "s"}`);
    } catch (err) {
      setCsvRows([]);
      setCsvName("");
      setError(err.message);
    }
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "products-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setRowErrors([]);
    setMessage("");
    if (!products.length) {
      setError("Add at least one serial number, or upload a CSV.");
      return;
    }
    if (products.length > MAX_BULK) {
      setError(`At most ${MAX_BULK} products per import — you have ${products.length}.`);
      return;
    }
    setSaving(true);
    try {
      const res = await registerAdminProductsBulk(products);
      setMessage(`${res.data?.created ?? products.length} products registered.`);
      setSerialsText("");
      setCsvRows([]);
      setCsvName("");
      onSaved();
    } catch (err) {
      setError(err.message);
      setRowErrors(err.details || []);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.card} style={{ padding: "1.25rem" }}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div>
          <h3 style={{ fontSize: "0.95rem", marginBottom: "0.25rem" }}>Shared details</h3>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Applied to every serial below. CSV columns override these per row.
          </p>
        </div>
        <ProductFields form={shared} onChange={onChange} showSerial={false} requireAll={false} />

        <Field label="Serial numbers (one per line, or comma separated)">
          <textarea
            className={styles.formInput}
            rows={6}
            placeholder={"CH7XW24050012\nCH7XW24050013\nCH7XW24050014"}
            value={serialsText}
            onChange={(e) => setSerialsText(e.target.value)}
            style={{ fontFamily: "monospace", resize: "vertical" }}
          />
        </Field>

        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className={styles.viewBtn} onClick={() => fileRef.current?.click()}>
            Upload CSV
          </button>
          <button type="button" className={styles.viewBtn} onClick={downloadTemplate}>
            Download CSV template
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={handleCsv} />
          {csvName && (
            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
              {csvName}{" "}
              <button
                type="button"
                className={styles.viewBtn}
                onClick={() => {
                  setCsvRows([]);
                  setCsvName("");
                }}
              >
                Remove
              </button>
            </span>
          )}
        </div>

        {error && <p style={errorText}>{error}</p>}
        {rowErrors.length > 0 && (
          <div style={{ maxHeight: 220, overflow: "auto", border: "1px solid var(--border)", borderRadius: 8 }}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Serial</th>
                  <th>Problem</th>
                </tr>
              </thead>
              <tbody>
                {rowErrors.map((r) => (
                  <tr key={`${r.row}-${r.serial_number}`}>
                    <td>{r.row}</td>
                    <td className={styles.mono}>{r.serial_number || "—"}</td>
                    <td style={{ color: "var(--status-rejected-text)" }}>{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {message && <p style={successText}>{message}</p>}

        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <button className={styles.btnPrimary} type="submit" disabled={saving || products.length === 0}>
            {saving ? "Importing…" : `Import ${products.length || ""} product${products.length === 1 ? "" : "s"}`}
          </button>
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            All rows are checked first — if any row has a problem, nothing is imported.
          </span>
        </div>
      </form>
    </div>
  );
}

/////////////////////////////////////////////////////////////////////////// Edit
function EditPanel({ product, onClose, onSaved }) {
  const [form, setForm] = useState(() =>
    Object.fromEntries(
      FIELDS.map((f) => [f, product[f] === null || product[f] === undefined ? "" : String(product[f]).slice(0, f.endsWith("_date") ? 10 : undefined)]),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const onChange = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.grn_date && form.invoice_date && form.grn_date < form.invoice_date) {
      setError("GRN date cannot be before invoice date");
      return;
    }
    setSaving(true);
    try {
      await updateAdminProduct(product.id, cleanPayload(form));
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.card} style={{ padding: "1.25rem", border: "1px solid var(--primary)" }}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <h3 style={{ fontSize: "0.95rem" }}>
          Edit <span className={styles.mono}>{product.serial_number}</span>
        </h3>
        <ProductFields form={form} onChange={onChange} />
        {error && <p style={errorText}>{error}</p>}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className={styles.btnPrimary} type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save Changes"}
          </button>
          <button type="button" className={styles.viewBtn} onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

/////////////////////////////////////////////////////////////////////////// Page
export default function AdminProductsPage() {
  const { confirm } = useDialog();
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [panel, setPanel] = useState(null); // null | "single" | "bulk"
  const [editing, setEditing] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const reload = (toFirstPage = false) => {
    setLoading(true);
    if (toFirstPage) setPage(1);
    setReloadKey((k) => k + 1);
  };

  // Debounce search so we don't hit the API on every keystroke
  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return;
    const t = setTimeout(() => {
      setLoading(true);
      setPage(1);
      setSearch(next);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  useEffect(() => {
    let cancelled = false;
    getAdminProducts({ search, page, limit: PAGE_SIZE })
      .then((res) => {
        if (cancelled) return;
        setError("");
        setProducts(res.data?.products || []);
        setTotal(res.data?.total || 0);
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [search, page, reloadKey]);

  const goToPage = (p) => {
    setLoading(true);
    setPage(p);
  };

  const handleDelete = async (p) => {
    const ok = await confirm({
      title: `Delete ${p.serial_number}?`,
      message:
        "Use this only for serials registered by mistake. Products that already have an RMA can't be deleted.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    setDeletingId(p.id);
    setError("");
    try {
      await deleteAdminProduct(p.id);
      if (editing?.id === p.id) setEditing(null);
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const togglePanel = (name) => {
    setPanel((current) => (current === name ? null : name));
    setEditing(null);
  };

  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);

  const actions = (p) => (
    <div style={{ display: "flex", gap: "0.4rem" }}>
      <button
        className={styles.viewBtn}
        onClick={() => {
          setPanel(null);
          setEditing(p);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      >
        Edit
      </button>
      <button
        className={styles.viewBtn}
        style={{ color: "var(--status-rejected-text)" }}
        disabled={deletingId === p.id}
        onClick={() => handleDelete(p)}
      >
        {deletingId === p.id ? "Deleting…" : "Delete"}
      </button>
    </div>
  );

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
          <h2>Products</h2>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button className={styles.btnPrimary} onClick={() => togglePanel("single")}>
              {panel === "single" ? "Close" : "Register Product"}
            </button>
            <button className={styles.btnPrimary} onClick={() => togglePanel("bulk")}>
              {panel === "bulk" ? "Close" : "Bulk Import"}
            </button>
          </div>
        </div>

        {panel === "single" && <RegisterPanel onSaved={() => reload(true)} />}
        {panel === "bulk" && <BulkPanel onSaved={() => reload(true)} />}
        {editing && (
          <EditPanel key={editing.id} product={editing} onClose={() => setEditing(null)} onSaved={() => reload()} />
        )}

        <input
          className={styles.formInput}
          style={{ maxWidth: 360 }}
          placeholder="Search serial, product or invoice…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        {error && products.length > 0 && <p style={errorText}>{error}</p>}

        <div className={styles.card}>
          {loading ? (
            <div className={styles.empty}>Loading…</div>
          ) : error && products.length === 0 ? (
            <div className={styles.empty}>{error}</div>
          ) : products.length === 0 ? (
            <div className={styles.empty}>No products found.</div>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Serial No.</th>
                    <th>Product</th>
                    <th>Invoice</th>
                    <th>GRN Date</th>
                    <th>Warranty</th>
                    <th>Expiry</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className={styles.mono}>
                        {p.serial_number}
                        <ReplacementLink product={p} />
                      </td>
                      <td>{p.product_name}</td>
                      <td>
                        {p.invoice_number || "—"}
                        {p.invoice_date && (
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                            {formatDate(p.invoice_date)}
                          </div>
                        )}
                      </td>
                      <td style={{ color: "var(--text-muted)" }}>{formatDate(p.grn_date)}</td>
                      <td>{p.warranty_months} mo</td>
                      <td style={{ color: "var(--text-muted)" }}>{formatDate(p.warranty_expiry)}</td>
                      <td>
                        <span className={`${styles.badge} ${warrantyClass(p.warranty_status)}`}>
                          {p.warranty_status || "Awaiting GRN"}
                        </span>
                      </td>
                      <td>{actions(p)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={styles.cardList}>
                {products.map((p) => (
                  <div key={p.id} className={styles.rmaCard}>
                    <div className={styles.rmaCardTop}>
                      <span className={`${styles.rmaCardNumber} ${styles.mono}`}>{p.serial_number}</span>
                      <span className={`${styles.badge} ${warrantyClass(p.warranty_status)}`}>
                        {p.warranty_status || "Awaiting GRN"}
                      </span>
                    </div>
                    <ReplacementLink product={p} />
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Product</span>
                      <span>{p.product_name}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Invoice</span>
                      <span>{p.invoice_number || "—"}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>GRN Date</span>
                      <span style={{ color: "var(--text-muted)" }}>{formatDate(p.grn_date)}</span>
                    </div>
                    <div className={styles.rmaCardRow}>
                      <span className={styles.rmaCardLabel}>Expiry</span>
                      <span style={{ color: "var(--text-muted)" }}>{formatDate(p.warranty_expiry)}</span>
                    </div>
                    <div style={{ marginTop: "0.4rem" }}>{actions(p)}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {totalPages > 1 && (
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", justifyContent: "flex-end" }}>
            <button className={styles.viewBtn} disabled={page <= 1} onClick={() => goToPage(page - 1)}>
              Previous
            </button>
            <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
              Page {page} of {totalPages} · {total} products
            </span>
            <button className={styles.viewBtn} disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>
              Next
            </button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
