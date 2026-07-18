"use client";

import { Fragment, useState, useRef, useEffect } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import SerialScanner from "../../../components/ui/SerialScanner";
import {
  createRma,
  presignUpload,
  uploadFileToS3,
  getShippingEstimate,
  getProfile,
} from "../../../components/lib/api";
import styles from "./page.module.scss";

const STEPS = ["Product Info", "Attachments", "Review & Submit"];

const PRODUCTS = [
  "Charger 7kW",
  "Charger 22kW",
  "Charger 50kW",
  "Cable Type 2",
  "Cable CCS2",
  "Adapter",
  "BMS 48V",
];
const ISSUE_TYPES = [
  "Not powering on",
  "Overheating",
  "Charging error",
  "Physical damage",
  "Display issue",
  "Communication fault",
  "Other",
];

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// TODO: replace with a real GET /products/verify/:serial lookup once a product/warranty registry exists on the backend.
function mockVerifySerial(serial) {
  let hash = 0;
  for (let i = 0; i < serial.length; i++)
    hash = (hash * 31 + serial.charCodeAt(i)) >>> 0;

  const product = PRODUCTS[hash % PRODUCTS.length];
  const purchase = new Date();
  purchase.setDate(purchase.getDate() - (hash % 700));
  const expiry = new Date(purchase);
  expiry.setFullYear(expiry.getFullYear() + 2);
  const underWarranty = expiry.getTime() > Date.now();

  return {
    product,
    purchase_date: purchase.toISOString().split("T")[0],
    warranty_status: underWarranty ? "Under Warranty" : "Out of Warranty",
    warranty_expiry: expiry.toISOString().split("T")[0],
  };
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
////////////////////////////////////// Function to decide if charge applies

const isChargable = (f, v) =>
  v?.warranty_status === "Out of Warranty" ||
  f.issue_type === "Physical damage";

export default function CreateRmaPage() {
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [rmaNumber, setRmaNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [agreed, setAgreed] = useState(false);
  const fileInputRef = useRef(null);
  const [drag, setDrag] = useState(false);

  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(null);
  const [scanning, setScanning] = useState(false);

  const [recording, setRecording] = useState(false);
  const [audioNote, setAudioNote] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const [shippingEstimate, setShippingEstimate] = useState(null);
  const [estimateLoading, setEstimateLoading] = useState(false);
  const [estimateError, setEstimateError] = useState("");

  const [form, setForm] = useState({
    product_name: "",
    product_serial: "",
    purchase_date: "",
    warranty_status: "",
    warranty_expiry: "",
    issue_type: "",
    issue_description: "",
    pickup_same_as_profile: true,
    pickup_address_line1: "",
    pickup_city: "",
    pickup_state: "",
    pickup_pincode: "",
  });
  const [files, setFiles] = useState([]);
  const [profileAddress, setProfileAddress] = useState(null);

  useEffect(() => {
    getProfile()
      .then((res) => setProfileAddress(res.data))
      .catch(() => setProfileAddress(null));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchEstimate = async () => {
      if (!isChargable(form, verified)) {
        setShippingEstimate(null);
        setEstimateError("");
        return;
      }
      setEstimateLoading(true);
      setEstimateError("");
      try {
        const res = await getShippingEstimate();
        if (!cancelled) setShippingEstimate(res.data);
      } catch (err) {
        if (!cancelled)
          setEstimateError(err.message || "Could not fetch shipping estimate");
      } finally {
        if (!cancelled) setEstimateLoading(false);
      }
    };

    fetchEstimate();
    return () => {
      cancelled = true;
    };
  }, [form, verified]);
  const handleVerify = async () => {
    if (!form.product_serial.trim()) return;
    setVerifying(true);
    setVerified(null);
    // simulate a lookup round-trip
    await new Promise((r) => setTimeout(r, 700));
    const result = mockVerifySerial(form.product_serial.trim());
    setForm((f) => ({
      ...f,
      product_name: result.product,
      purchase_date: result.purchase_date,
      warranty_status: result.warranty_status,
      warranty_expiry: result.warranty_expiry,
    }));
    setVerified(result);
    setVerifying(false);
  };

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    audioChunksRef.current = [];
    recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
      setAudioNote({ blob, url: URL.createObjectURL(blob) });
      stream.getTracks().forEach((t) => t.stop());
    };
    mediaRecorderRef.current = recorder;
    recorder.start();
    setRecording(true);
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const removeAudioNote = () => {
    if (audioNote?.url) URL.revokeObjectURL(audioNote.url);
    setAudioNote(null);
  };

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const handleScanned = (text) => {
    setForm((f) => ({ ...f, product_serial: text }));
    setVerified(null);
    setScanning(false);
  };

  const addFiles = (incoming) => {
    const arr = Array.from(incoming).slice(0, 5 - files.length);
    setFiles((f) => [...f, ...arr]);
  };

  const removeFile = (i) => setFiles((f) => f.filter((_, idx) => idx !== i));

  const handleDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    addFiles(e.dataTransfer.files);
  };

  const handleSubmit = async () => {
    setError("");
    setLoading(true);
    try {
      ////////////////////////////// Upload function
      const uploadOne = async (file, kind = "file") => {
        const presign = await presignUpload(
          file.name,
          file.type || "application/octet-stream",
          file.size,
        );
        await uploadFileToS3(presign.data.upload_url, file);
        return { file_name: file.name, file_url: presign.data.file_url, kind };
      };

      ///////////////////////////////// Actually Uploading
      const attachments = await Promise.all([
        ...files.map((f) => uploadOne(f)),
        ...(audioNote
          ? [
              uploadOne(
                new File([audioNote.blob], "voice-note.webm", {
                  type: "audio/webm",
                }),
                "audio",
              ),
            ]
          : []),
      ]);

      //   {
      //     file_name: "image.jpg",
      //     file_url: "https://...",
      //     kind: "file"
      //   },
      //   {
      //     file_name: "video.mp4",
      //     file_url: "https://...",
      //     kind: "file"
      //   },
      //   {
      //     file_name: "invoice.pdf",
      //     file_url: "https://...",
      //     kind: "file"
      //   }
      // ]
      const res = await createRma({ ...form, attachments });
      setRmaNumber(res.data?.rma_number || "RMA-2024-0014");
      setSubmitted(true);
    } catch (err) {
      setError(err.message || "Something went wrong while submitting the RMA.");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSubmitted(false);
    setStep(0);
    setForm({
      product_name: "",
      product_serial: "",
      purchase_date: "",
      warranty_status: "",
      warranty_expiry: "",
      issue_type: "",
      issue_description: "",
      pickup_same_as_profile: true,
      pickup_address_line1: "",
      pickup_city: "",
      pickup_state: "",
      pickup_pincode: "",
    });
    setFiles([]);
    setAgreed(false);
    setVerified(null);
    removeAudioNote();
  };

  const canNext = () => {
    if (step === 0) {
      const pickupAddressOk =
        form.pickup_same_as_profile ||
        (form.pickup_address_line1 &&
          form.pickup_city &&
          form.pickup_state &&
          form.pickup_pincode);
      return (
        verified &&
        form.product_serial &&
        form.issue_type &&
        form.issue_description &&
        pickupAddressOk
      );
    }
    if (step === 1) return true;
    return agreed;
  };

  if (submitted) {
    return (
      <DashboardLayout>
        <div className={styles.page}>
          <div className={styles.card}>
            <div className={styles.success}>
              <div className={styles.checkCircle}>
                <CheckIcon />
              </div>
              <h3>RMA Submitted Successfully!</h3>
              <p>Your RMA number is</p>
              <div className={styles.rmaNum}>{rmaNumber}</div>
              <p
                style={{
                  fontSize: "0.83rem",
                  color: "var(--text-muted)",
                  maxWidth: 340,
                }}
              >
                We will review your request and get back to you soon.
              </p>
              <div
                className={styles.successActions}
                style={{ marginTop: "1.5rem" }}
              >
                <Link href="/rmas" className={styles.btnPrimary}>
                  Go to My RMAs
                </Link>
                <button className={styles.btnOutline} onClick={resetForm}>
                  Create Another RMA
                </button>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className={styles.page}>
        {/* Stepper */}
        <div className={styles.stepper}>
          {STEPS.map((label, i) => (
            <Fragment key={label}>
              <div
                className={`${styles.step} ${i === step ? styles.active : i < step ? styles.done : ""}`}
              >
                <div className={styles.stepNum}>
                  {i < step ? <CheckIcon /> : i + 1}
                </div>
                <span className={styles.stepLabel}>{label}</span>
              </div>
              {i < STEPS.length - 1 && <div className={styles.stepDivider} />}
            </Fragment>
          ))}
        </div>

        {/* Step 1 – Product Info */}
        {step === 0 && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Product Information</h3>
              <p>Enter the product details for this RMA request</p>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.field}>
                <label>
                  Serial Number <span className={styles.req}>*</span>
                </label>
                <div className={styles.verifyRow}>
                  <input
                    className={styles.input}
                    placeholder="e.g. CH7XW24050012"
                    value={form.product_serial}
                    onChange={(e) => {
                      set("product_serial")(e);
                      setVerified(null);
                    }}
                  />
                  <button
                    type="button"
                    className={styles.btnScan}
                    onClick={() => setScanning(true)}
                    aria-label="Scan serial number"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                      <line x1="7" y1="12" x2="17" y2="12" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.btnVerify}
                    onClick={handleVerify}
                    disabled={!form.product_serial.trim() || verifying}
                  >
                    {verifying ? "Verifying…" : "Verify"}
                  </button>
                </div>
              </div>

              {verified && (
                <div className={styles.verifyResult}>
                  <div className={styles.verifyRowItem}>
                    <span className={styles.label}>Product</span>
                    <span className={styles.value}>{verified.product}</span>
                  </div>
                  <div className={styles.verifyRowItem}>
                    <span className={styles.label}>Purchase Date</span>
                    <span className={styles.value}>
                      {formatDate(verified.purchase_date)}
                    </span>
                  </div>
                  <div className={styles.verifyRowItem}>
                    <span className={styles.label}>Warranty</span>
                    <span
                      className={
                        verified.warranty_status === "Under Warranty"
                          ? styles.warrantyOk
                          : styles.warrantyExpired
                      }
                    >
                      {verified.warranty_status === "Under Warranty"
                        ? "✅"
                        : "⚠️"}{" "}
                      {verified.warranty_status}
                    </span>
                  </div>
                  <div className={styles.verifyRowItem}>
                    <span className={styles.label}>Warranty Expiry</span>
                    <span className={styles.value}>
                      {formatDate(verified.warranty_expiry)}
                    </span>
                  </div>
                </div>
              )}

              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label>
                    Issue Type <span className={styles.req}>*</span>
                  </label>
                  <select
                    className={styles.select}
                    value={form.issue_type}
                    onChange={set("issue_type")}
                  >
                    <option value="">Select issue</option>
                    {ISSUE_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  {isChargable(form, verified) && (
                    <div className={styles.issueWarning}>
                      {form.issue_type === "Physical damage" && (
                        <div>
                          ⚠️ Physical damage is not covered under warranty.
                        </div>
                      )}
                      {verified?.warranty_status === "Out of Warranty" && (
                        <div>⚠️ This product is out of warranty.</div>
                      )}
                      {estimateLoading && (
                        <div>Calculating return shipment charge…</div>
                      )}
                      {estimateError && <div>{estimateError}</div>}
                      {shippingEstimate && (
                        <div>
                          Return shipment charge:{" "}
                          <strong>₹{shippingEstimate.rate}</strong> via{" "}
                          {shippingEstimate.courier_name} (est.{" "}
                          {shippingEstimate.estimated_days} days)
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.field}>
                <label>
                  Issue Description <span className={styles.req}>*</span>
                </label>
                <textarea
                  className={styles.textarea}
                  placeholder="Describe the issue in detail…"
                  value={form.issue_description}
                  onChange={set("issue_description")}
                  maxLength={500}
                />
                <span className={styles.charCount}>
                  {form.issue_description.length}/500
                </span>
              </div>

              <div className={styles.field}>
                <label>Audio Description</label>
                {!audioNote ? (
                  <button
                    type="button"
                    className={
                      recording ? styles.btnRecordActive : styles.btnRecord
                    }
                    onClick={recording ? stopRecording : startRecording}
                  >
                    {recording ? "■ Stop Recording" : "🎤 Record Voice Note"}
                  </button>
                ) : (
                  <div className={styles.audioPreview}>
                    <audio controls src={audioNote.url} />
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={removeAudioNote}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              <div className={styles.field}>
                <label>
                  Pickup Address <span className={styles.req}>*</span>
                </label>
                <label className={styles.checkRow}>
                  <input
                    type="radio"
                    name="pickup_address_choice"
                    checked={form.pickup_same_as_profile}
                    onChange={() =>
                      setForm((f) => ({ ...f, pickup_same_as_profile: true }))
                    }
                  />
                  Same as my registered address
                  {form.pickup_same_as_profile && profileAddress && (
                    <span style={{ marginLeft: "0.4rem" }}>
                      — {profileAddress.address_line1}, {profileAddress.city},{" "}
                      {profileAddress.state} {profileAddress.pincode}
                    </span>
                  )}
                </label>
                <label className={styles.checkRow}>
                  <input
                    type="radio"
                    name="pickup_address_choice"
                    checked={!form.pickup_same_as_profile}
                    onChange={() =>
                      setForm((f) => ({ ...f, pickup_same_as_profile: false }))
                    }
                  />
                  Use a different pickup address
                </label>

                {!form.pickup_same_as_profile && (
                  <div className={styles.formGrid} style={{ marginTop: "0.75rem" }}>
                    <div className={styles.field}>
                      <label>
                        Address Line <span className={styles.req}>*</span>
                      </label>
                      <input
                        className={styles.input}
                        placeholder="Street, building, area"
                        value={form.pickup_address_line1}
                        onChange={set("pickup_address_line1")}
                      />
                    </div>
                    <div className={styles.field}>
                      <label>
                        City <span className={styles.req}>*</span>
                      </label>
                      <input
                        className={styles.input}
                        placeholder="City"
                        value={form.pickup_city}
                        onChange={set("pickup_city")}
                      />
                    </div>
                    <div className={styles.field}>
                      <label>
                        State <span className={styles.req}>*</span>
                      </label>
                      <input
                        className={styles.input}
                        placeholder="State"
                        value={form.pickup_state}
                        onChange={set("pickup_state")}
                      />
                    </div>
                    <div className={styles.field}>
                      <label>
                        Pincode <span className={styles.req}>*</span>
                      </label>
                      <input
                        className={styles.input}
                        placeholder="Pincode"
                        value={form.pickup_pincode}
                        onChange={set("pickup_pincode")}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className={styles.cardFooter}>
              <Link href="/rmas" className={styles.btnBack}>
                Cancel
              </Link>
              <button
                className={styles.btnNext}
                onClick={() => setStep(1)}
                disabled={!canNext()}
              >
                Next →
              </button>
            </div>
          </div>
        )}

        {/* Step 2 –---------------------------------------- Attachments */}
        {step === 1 && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Attachments</h3>
              <p>
                Upload relevant files (Invoice, Images, Videos, etc.) — max 10
                MB each
              </p>
            </div>
            <div className={styles.cardBody}>
              <div
                className={`${styles.dropzone} ${drag ? styles.drag : ""}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={handleDrop}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                <p>Drag &amp; drop files here</p>
                <span>or click to browse · Max file size: 10 MB</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  style={{ display: "none" }}
                  onChange={(e) => addFiles(e.target.files)}
                  accept="image/*,.pdf,.mp4,.mov"
                />
              </div>

              {files.length > 0 && (
                <div className={styles.fileList}>
                  {files.map((file, i) => (
                    <div key={i} className={styles.fileItem}>
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                      <span className={styles.fileName}>{file.name}</span>
                      <span className={styles.fileSize}>
                        {formatBytes(file.size)}
                      </span>
                      <button
                        className={styles.removeBtn}
                        onClick={() => removeFile(i)}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className={styles.cardFooter}>
              <button className={styles.btnBack} onClick={() => setStep(0)}>
                ← Back
              </button>
              <button className={styles.btnNext} onClick={() => setStep(2)}>
                Next →
              </button>
            </div>
          </div>
        )}

        {/* Step 3 – Review & Submit */}
        {step === 2 && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Review Your RMA</h3>
              <p>Please review all information before submitting</p>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.reviewGrid}>
                <div className={styles.reviewSection}>
                  <h4>Product Information</h4>
                  {[
                    ["Product", form.product_name],
                    ["Serial Number", form.product_serial],
                    [
                      "Purchase Date",
                      form.purchase_date ? formatDate(form.purchase_date) : "—",
                    ],
                    ["Warranty Status", form.warranty_status || "—"],
                    [
                      "Warranty Expiry",
                      form.warranty_expiry
                        ? formatDate(form.warranty_expiry)
                        : "—",
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className={styles.reviewRow}>
                      <span className={styles.label}>{label}</span>
                      <span className={styles.value}>{value}</span>
                    </div>
                  ))}
                </div>
                <div className={styles.reviewSection}>
                  <h4>Issue Information</h4>
                  {[
                    ["Issue Type", form.issue_type],
                    ["Description", form.issue_description],
                  ].map(([label, value]) => (
                    <div key={label} className={styles.reviewRow}>
                      <span className={styles.label}>{label}</span>
                      <span className={styles.value}>{value}</span>
                    </div>
                  ))}
                </div>
                <div className={styles.reviewSection}>
                  <h4>Pickup Address</h4>
                  <div className={styles.reviewRow}>
                    <span className={styles.value}>
                      {form.pickup_same_as_profile
                        ? profileAddress
                          ? `${profileAddress.address_line1}, ${profileAddress.city}, ${profileAddress.state} ${profileAddress.pincode}`
                          : "Same as my registered address"
                        : `${form.pickup_address_line1}, ${form.pickup_city}, ${form.pickup_state} ${form.pickup_pincode}`}
                    </span>
                  </div>
                </div>
              </div>

              {files.length > 0 && (
                <div className={styles.reviewSection}>
                  <h4>Attachments ({files.length})</h4>
                  <div className={styles.fileList}>
                    {files.map((f, i) => (
                      <div key={i} className={styles.fileItem}>
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                        <span className={styles.fileName}>{f.name}</span>
                        <span className={styles.fileSize}>
                          {formatBytes(f.size)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {audioNote && (
                <div className={styles.reviewSection}>
                  <h4>Audio Description</h4>
                  <audio
                    controls
                    src={audioNote.url}
                    style={{ width: "100%" }}
                  />
                </div>
              )}

              <label className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                I confirm that all information provided is accurate.
              </label>

              {error && <p className={styles.error}>{error}</p>}
            </div>
            <div className={styles.cardFooter}>
              <button className={styles.btnBack} onClick={() => setStep(1)}>
                ← Back
              </button>
              <button
                className={styles.btnNext}
                onClick={handleSubmit}
                disabled={!agreed || loading}
              >
                {loading ? "Submitting…" : "Submit RMA"}
              </button>
            </div>
          </div>
        )}
      </div>

      {scanning && (
        <SerialScanner
          onDetected={handleScanned}
          onClose={() => setScanning(false)}
        />
      )}
    </DashboardLayout>
  );
}
