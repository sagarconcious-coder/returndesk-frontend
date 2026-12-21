"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { readSheet } from "read-excel-file/universal-single-thread";
import DashboardLayout from "../../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../../components/ui/adminNav";
import { registerAdminProductsBulk } from "../../../../components/lib/api";
import {
  MAX_BULK_PER_REQUEST,
  TEMPLATE_COLUMNS,
  headerToField,
  cellToField,
  productRowProblems,
  rowToPayload,
} from "../../../../components/lib/productImport";
import styles from "../../../rmas/page.module.scss";

const PREVIEW_LIMIT = 500; // rows drawn in the preview table (all rows are still checked and imported)

const errorText = { color: "var(--status-rejected-text)", fontSize: "0.85rem" };
const successText = { color: "var(--status-approved-text)", fontSize: "0.85rem" };
const mutedText = { color: "var(--text-muted)", fontSize: "0.8rem" };

const TEMPLATE_CSV =
  `${TEMPLATE_COLUMNS.join(",")}\n` +
  "CC5825BAGIB0100245,AEIDTH Charger,36,INV-1001,2026-11-20,Noida,2026-11-22,Noida WH,COURIER,BlueDart,BD123456,,,,\n";

// First sheet → [{ excelRow, data: { field: "value" } }]; excelRow is the row number Excel shows
const sheetToRows = (sheet) => {
  const headerIndex = sheet.findIndex((r) => r.some((cell) => headerToField(cell) === "serial_number"));
  if (headerIndex === -1) {
    throw new Error("Couldn't find a serial number column. The header row needs a column named serial_number (or Serial No / SN).");
  }
  const fields = sheet[headerIndex].map(headerToField);
  const rows = [];
  sheet.slice(headerIndex + 1).forEach((cells, i) => {
    const data = {};
    fields.forEach((field, c) => {
      if (field) data[field] = cellToField(field, cells[c]);
    });
    if (Object.values(data).some((v) => v !== "")) rows.push({ excelRow: headerIndex + i + 2, data });
  });
  if (!rows.length) throw new Error("The sheet has a header row but no chargers under it.");
  return rows;
};

export default function ImportProductsPage() {
  const fileRef = useRef(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [readError, setReadError] = useState("");
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState(null); // { imported, message, ok }
  const [serverErrors, setServerErrors] = useState({}); // excelRow → message
  // Chargers imported before a batch failed — skipped when the corrected file is uploaded again
  const [alreadyImported, setAlreadyImported] = useState(0);
  const [skipImported, setSkipImported] = useState(true);

  // Rows to send this time, each with its problems (row checks + duplicates in the file)
  const checked = useMemo(() => {
    const active = alreadyImported && skipImported ? rows.slice(alreadyImported) : rows;
    const firstRowOf = new Map();
    return active.map((r) => {
      const problems = productRowProblems(r.data);
      const serial = r.data.serial_number;
      if (serial) {
        if (firstRowOf.has(serial)) problems.push(`Same serial as row ${firstRowOf.get(serial)}`);
        else firstRowOf.set(serial, r.excelRow);
      }
      if (serverErrors[r.excelRow]) problems.push(serverErrors[r.excelRow]);
      return { ...r, problems };
    });
  }, [rows, alreadyImported, skipImported, serverErrors]);

  const problemCount = checked.filter((r) => r.problems.length).length;
  const shown = (onlyProblems ? checked.filter((r) => r.problems.length) : checked).slice(0, PREVIEW_LIMIT);
  const batches = Math.ceil(checked.length / MAX_BULK_PER_REQUEST);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setReadError("");
    setResult(null);
    setServerErrors({});
    setRows([]);
    setFileName(file.name);
    if (!/\.xlsx$/i.test(file.name)) {
      setReadError("Please choose an .xlsx file. For an old .xls or a .csv, open it in Excel and Save As \"Excel Workbook (.xlsx)\".");
      return;
    }
    try {
      const sheet = await readSheet(await file.arrayBuffer());
      setRows(sheetToRows(sheet));
    } catch (err) {
      setReadError(
        err?.name === "InvalidInputError"
          ? "This doesn't look like an .xlsx file. Open it in Excel and Save As \"Excel Workbook (.xlsx)\"."
          : err.message || "Couldn't read this file.",
      );
    }
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "chargers-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Sent 500 rows at a time. Each batch is all-or-nothing on the server; if one is refused,
  // the batches before it stay imported and the rest are not sent.
  const handleImport = async () => {
    setImporting(true);
    setResult(null);
    setServerErrors({});
    let imported = 0;
    try {
      for (let b = 0; b < batches; b++) {
        const batch = checked.slice(b * MAX_BULK_PER_REQUEST, (b + 1) * MAX_BULK_PER_REQUEST);
        setProgress(`Importing chargers ${imported + 1}–${imported + batch.length} of ${checked.length}…`);
        try {
          await registerAdminProductsBulk(batch.map((r) => rowToPayload(r.data)));
        } catch (err) {
          // per-row errors come back numbered from 1 within the batch
          const byRow = {};
          for (const d of err.details || []) {
            const row = batch[d.row - 1];
            if (row) byRow[row.excelRow] = d.message;
          }
          setServerErrors(byRow);
          if (imported) {
            setAlreadyImported((n) => n + imported);
            setSkipImported(true);
          }
          setResult({
            ok: false,
            imported,
            message:
              (imported
                ? `${imported} chargers were imported (up to Excel row ${checked[imported - 1].excelRow}). `
                : "Nothing was imported. ") +
              `The batch starting at Excel row ${batch[0].excelRow} was refused: ${err.message}. ` +
              "Fix the rows marked below and upload the file again" +
              (imported ? " — the chargers already imported will be skipped." : "."),
          });
          if (Object.keys(byRow).length) setOnlyProblems(true);
          return;
        }
        imported += batch.length;
      }
      setResult({ ok: true, imported, message: `All ${imported} chargers were imported into Products.` });
      setRows([]);
      setFileName("");
      setAlreadyImported(0);
    } finally {
      setImporting(false);
      setProgress("");
    }
  };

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
          <h2>Import Chargers from Excel</h2>
          <Link href="/admin/products" className={styles.viewBtn}>
            ← Back to Products
          </Link>
        </div>

        <div className={styles.card} style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <p style={mutedText}>
            Upload an Excel file (.xlsx) with one charger per row. The first sheet is read; the header row needs at
            least <strong>serial_number, product_name, invoice_number</strong> and <strong>invoice_date</strong>.
            Optional: warranty_months (default 36), invoice_location, grn_date, grn_location, dispatch_mode
            (FTP_PTL / COURIER / CARGO), courier_name, tracking_number, weight_kg, length_cm, breadth_cm, height_cm.
            If any serial is already in Products, that part of the file is refused.
          </p>

          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" className={styles.btnPrimary} disabled={importing} onClick={() => fileRef.current?.click()}>
              {fileName ? "Choose another file" : "Choose Excel file"}
            </button>
            <button type="button" className={styles.viewBtn} onClick={downloadTemplate}>
              Download template (opens in Excel)
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              hidden
              onChange={handleFile}
            />
            {fileName && <span style={mutedText}>{fileName}</span>}
          </div>

          {readError && <p style={errorText}>{readError}</p>}
          {result && <p style={result.ok ? successText : errorText}>{result.message}</p>}

          {alreadyImported > 0 && rows.length > 0 && (
            <label style={{ ...mutedText, display: "flex", gap: "0.5rem", alignItems: "center" }}>
              <input type="checkbox" checked={skipImported} onChange={(e) => setSkipImported(e.target.checked)} />
              Skip the first {alreadyImported} chargers — already imported from the earlier upload
            </label>
          )}

          {rows.length > 0 && (
            <>
              <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
                <strong style={{ fontSize: "0.9rem" }}>
                  {checked.length} charger{checked.length === 1 ? "" : "s"} to import
                </strong>
                {problemCount > 0 ? (
                  <span style={errorText}>
                    {problemCount} row{problemCount === 1 ? "" : "s"} with problems — fix them in Excel and upload again
                  </span>
                ) : (
                  <span style={successText}>No problems found</span>
                )}
                <label style={{ ...mutedText, display: "flex", gap: "0.4rem", alignItems: "center" }}>
                  <input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} />
                  Show only rows with problems
                </label>
              </div>

              <div style={{ maxHeight: 460, overflow: "auto", border: "1px solid var(--border)", borderRadius: 8 }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Serial Number</th>
                      <th>Product</th>
                      <th>Invoice No.</th>
                      <th>Invoice Date</th>
                      <th>GRN Date</th>
                      <th>Warranty</th>
                      <th>Problems</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.excelRow} style={r.problems.length ? { background: "rgba(220, 38, 38, 0.06)" } : undefined}>
                        <td>{r.excelRow}</td>
                        <td className={styles.mono}>{r.data.serial_number || "—"}</td>
                        <td>{r.data.product_name || "—"}</td>
                        <td>{r.data.invoice_number || "—"}</td>
                        <td>{r.data.invoice_date || "—"}</td>
                        <td>{r.data.grn_date || "—"}</td>
                        <td>{r.data.warranty_months ? `${r.data.warranty_months} mo` : "36 mo"}</td>
                        <td style={{ color: "var(--status-rejected-text)", fontSize: "0.8rem" }}>
                          {r.problems.join("; ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(onlyProblems ? problemCount : checked.length) > PREVIEW_LIMIT && (
                <p style={mutedText}>Showing the first {PREVIEW_LIMIT} rows; every row is still checked and imported.</p>
              )}

              <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
                <button
                  className={styles.btnPrimary}
                  disabled={importing || problemCount > 0 || checked.length === 0}
                  onClick={handleImport}
                >
                  {importing ? "Importing…" : `Import ${checked.length} charger${checked.length === 1 ? "" : "s"}`}
                </button>
                <span style={mutedText}>
                  {progress ||
                    (batches > 1
                      ? `Sent in ${batches} parts of up to ${MAX_BULK_PER_REQUEST}. If a part is refused, the parts before it stay imported.`
                      : "If any row is refused, nothing is imported.")}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
