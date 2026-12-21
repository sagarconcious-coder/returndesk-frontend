// Shared by the Products page's CSV import and the Excel import page.
// The row checks mirror the API's normalizeProductInput (backend product.service.js), so
// most problems show up in the preview before anything is sent.

export const MAX_BULK_PER_REQUEST = 500; // the API's per-request limit (MAX_BULK_PRODUCTS)

export const DISPATCH_MODES = ["FTP_PTL", "COURIER", "CARGO"];

// Spreadsheet / CSV header (lower-cased, spaces/dots/dashes → "_") → API field name
export const HEADER_ALIASES = {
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

export const headerToField = (header) =>
  HEADER_ALIASES[String(header ?? "").trim().toLowerCase().replace(/[\s.-]+/g, "_")] || null;

export const TEMPLATE_COLUMNS = [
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

const DATE_FIELDS = new Set(["invoice_date", "grn_date"]);
const pad = (n) => String(n).padStart(2, "0");

// Excel date cells arrive as Date objects (UTC midnight); text dates may be
// YYYY-MM-DD or DD-MM-YYYY / DD/MM/YYYY / DD.MM.YYYY. Anything else is passed through
// unchanged so the row check reports it.
export const toIsoDate = (value) => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  }
  const s = String(value ?? "").trim();
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
  return s;
};

// Spreadsheet cell → the string the API expects ("" when empty)
export const cellToField = (field, value) => {
  if (value === null || value === undefined) return "";
  if (DATE_FIELDS.has(field)) return toIsoDate(value);
  if (value instanceof Date) return toIsoDate(value);
  return String(value).trim();
};

const isValidIsoDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const checkNumber = (value, label, max, problems) => {
  if (value === "" || value === undefined) return;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > max) problems.push(`${label} must be a number between 0 and ${max}`);
};

// Problems with one row, before it is sent (empty = looks fine)
export const productRowProblems = (row) => {
  const problems = [];
  const serial = row.serial_number || "";
  if (!serial) problems.push("Serial number is missing");
  else if (serial.length > 100) problems.push("Serial number is longer than 100 characters");
  if (!row.product_name) problems.push("Product name is missing");
  if (!row.invoice_number) problems.push("Invoice number is missing");

  const today = todayIso();
  for (const [field, label] of [
    ["invoice_date", "Invoice date"],
    ["grn_date", "GRN date"],
  ]) {
    const value = row[field];
    if (!value) {
      if (field === "invoice_date") problems.push("Invoice date is missing");
    } else if (!isValidIsoDate(value)) problems.push(`${label} "${value}" isn't a valid date (use YYYY-MM-DD)`);
    else if (value > today) problems.push(`${label} is in the future`);
  }
  if (isValidIsoDate(row.invoice_date || "") && isValidIsoDate(row.grn_date || "") && row.grn_date < row.invoice_date) {
    problems.push("GRN date is before the invoice date");
  }

  if (row.warranty_months) {
    const m = Number(row.warranty_months);
    if (!Number.isInteger(m) || m < 1 || m > 120) problems.push("Warranty months must be a whole number from 1 to 120");
  }
  if (row.dispatch_mode && !DISPATCH_MODES.includes(row.dispatch_mode.toUpperCase())) {
    problems.push(`Dispatch mode must be one of ${DISPATCH_MODES.join(", ")}`);
  }
  checkNumber(row.weight_kg, "Weight (kg)", 100, problems);
  checkNumber(row.length_cm, "Length (cm)", 300, problems);
  checkNumber(row.breadth_cm, "Breadth (cm)", 300, problems);
  checkNumber(row.height_cm, "Height (cm)", 300, problems);
  return problems;
};

// Drops empty values so the API applies its own defaults (e.g. warranty_months = 36)
export const rowToPayload = (row) => {
  const payload = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== "" && v !== null && v !== undefined));
  if (payload.warranty_months) payload.warranty_months = Number(payload.warranty_months);
  if (payload.dispatch_mode) payload.dispatch_mode = payload.dispatch_mode.toUpperCase();
  return payload;
};
