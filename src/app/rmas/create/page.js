"use client";

import { Fragment, useState, useRef, useEffect } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/ui/DashboardLayout";
import SerialScanner from "../../../components/ui/SerialScanner";
import {
  createRma,
  uploadFile,
  getProfile,
  verifyProduct,
} from "../../../components/lib/api";
import { compressImage } from "../../../components/lib/compressImage";
import { isTooLarge, tooLargeMessage, UPLOAD_LIMITS_TEXT } from "../../../components/lib/uploadLimits";
import styles from "./page.module.scss";
import {
  ADDRESS_INPUT_PROPS,
  PINCODE_INPUT_PROPS,
  MOBILE_INPUT_PROPS,
  addressProblems,
  normalizeIndianMobile,
} from "../../../components/lib/address";
import { StateSelect, CityOptions, PincodeHint } from "../../../components/ui/AddressFields";
import usePincodeAutofill from "../../../components/hooks/usePincodeAutofill";

const STEPS = ["Product Info", "Attachments", "Review & Submit"];

const ISSUE_TYPES = [
  "Not powering on (no LED is on)",
  "Red LED is always on",
  "Fan is not working",
  "Overheating",
  "Charging error",
  "Physical damage",
  "Display issue",
  "Communication fault",
  "Other",
];

// A different pickup address (e.g. another shop's) needs that place's contact mobile —
// the courier calls it for the pickup instead of the dealer
const pickupProblems = (form) => [
  ...addressProblems({
    address_line1: form.pickup_address_line1,
    city: form.pickup_city,
    state: form.pickup_state,
    pincode: form.pickup_pincode,
  }),
  ...(normalizeIndianMobile(form.pickup_phone) ? [] : ["Contact mobile must be a valid 10-digit number"]),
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
const MAX_FILES = 4;
const isChargable = (f, v) => v?.warranty_status === "Out of Warranty" || f.issue_type === "Physical damage";

export default function CreateRmaPage() {
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [rmaNumber, setRmaNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [agreed, setAgreed] = useState(false);
  const fileInputRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const [fileError, setFileError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(null);
  const [scanning, setScanning] = useState(false);

  const [recording, setRecording] = useState(false);
  const [audioNote, setAudioNote] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioStreamRef = useRef(null);
  const audioUrlRef = useRef(null);

  // Leaving the page mid-recording must release the microphone (otherwise the browser's
  // recording indicator stays on) and free the recorded note's object URL.
  useEffect(
    () => () => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
      }
      audioStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    },
    [],
  );

  const [form, setForm] = useState({
    product_name: "",
    product_serial: "",
    warranty_status: "",
    warranty_expiry: "",
    issue_type: "",
    issue_description: "",
    pickup_same_as_profile: true,
    pickup_address_line1: "",
    pickup_city: "",
    pickup_state: "",
    pickup_pincode: "",
    pickup_phone: "",
  });
  const [files, setFiles] = useState([]);
  const [profileAddress, setProfileAddress] = useState(null);

  useEffect(() => {
    getProfile()
      .then((res) => setProfileAddress(res.data))
      .catch(() => setProfileAddress(null));
  }, []);

  ////////////////////////////////////// Handle verifying of product's expiry
  const handleVerify = async () => {
    const serialNum = form.product_serial.trim();
    if (!serialNum) return;
    setVerifying(true);
    setVerified(null);
    setError("");

    try {
      ///////////////////////// Check the DB for the record of the product
      const res = await verifyProduct(serialNum);
      const result = {
        product: res.data.product_name,
        warranty_status: res.data.warranty_status,
        warranty_expiry: res.data.warranty_expiry,
        has_open_rma: !!res.data.has_open_rma,
        open_rma_number: res.data.open_rma_number || null,
      };
      setForm((f) => ({
        ...f,
        product_name: result.product,
        warranty_status: result.warranty_status,
        warranty_expiry: result.warranty_expiry,
      }));
      setVerified(result);
    } catch (err) {
      setError(err.message || "Could not verify this serial number.");
    } finally {
      setVerifying(false);
    }
  };

  const startRecording = async () => {
    setError("");
    let stream;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error("Voice recording isn't supported in this browser.");
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setError(
        err?.name === "NotAllowedError"
          ? "Microphone access was blocked. Allow it in your browser settings to record a voice note."
          : err?.name === "NotFoundError"
            ? "No microphone was found on this device."
            : err?.message || "Couldn't start recording.",
      );
      return;
    }
    const recorder = new MediaRecorder(stream);
    audioStreamRef.current = stream;
    audioChunksRef.current = [];
    recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      setAudioNote({ blob, url });
      stream.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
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
    audioUrlRef.current = null;
    setAudioNote(null);
  };

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const pincodeLookup = usePincodeAutofill({
    getCity: () => form.pickup_city,
    onFill: ({ state, city }) =>
      setForm((f) => ({
        ...f,
        pickup_state: state,
        ...(city !== undefined && { pickup_city: city }),
      })),
  });

  const handleScanned = (text) => {
    setForm((f) => ({ ...f, product_serial: text }));
    setVerified(null);
    setScanning(false);
  };
  // Patch one file entry by id. If the file was removed mid-upload, nothing matches → no-op.
  const updateItem = (id, patch) => setFiles((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  // Upload to the API → remember the key it returns. Used for first upload AND Retry.
  const uploadItem = async (id, file) => {
    updateItem(id, { status: "uploading", error: "" });
    try {
      const res = await uploadFile(file);
      ////// Update each item in files
      //   {
      //   id: crypto.randomUUID(),
      //   file,
      //   status: "done", // like change status to done
      //   key: res.data.key, the key returned by the server (sent again on submit)
      //   error: "",
      // }
      updateItem(id, { status: "done", key: res.data.key });
    } catch (err) {
      updateItem(id, { status: "failed", error: err.message || "Upload failed" });
    }
  };

  const addFiles = async (incoming) => {
    // Compress photos first so the size check runs on the smaller file
    const picked = await Promise.all(Array.from(incoming).map(compressImage));
    const tooBig = picked.filter(isTooLarge);
    const ok = picked.filter((f) => !isTooLarge(f));

    const slots = Math.max(0, MAX_FILES - files.length);
    const accepted = ok.slice(0, slots);
    const overLimit = ok.length - accepted.length;

    const messages = [];
    if (tooBig.length) {
      messages.push(`${tooBig.map(tooLargeMessage).join("; ")} — not added.`);
    }
    if (overLimit > 0) {
      messages.push(
        `You can attach up to ${MAX_FILES} files — ${overLimit} file${overLimit > 1 ? "s were" : " was"} not added.`,
      );
    }
    setFileError(messages.join(" "));

    const items = accepted.map((file) => ({
      id: crypto.randomUUID(),
      file,
      status: "uploading",
      key: null,
      error: "",
    }));
    setFiles((f) => [...f, ...items]);
    items.forEach((it) => uploadItem(it.id, it.file));
  };

  const removeFile = (id) => {
    setFiles((f) => f.filter((it) => it.id !== id));
    setFileError("");
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    addFiles(e.dataTransfer.files);
  };

  ///////////////////////////// Function to handle submit of RMA
  const handleSubmit = async () => {
    setError("");

    // Don't submit while uploads are still running or have failed
    if (files.some((f) => f.status === "uploading")) {
      setError("Please wait for uploads to finish");
      return;
    }
    // Don't submit if some file is failed to upload
    if (files.some((f) => f.status === "failed")) {
      setError("Some files failed to upload. Retry or remove them.");
      return;
    }
    setLoading(true);
    try {
      // Photos were already uploaded to tmp/ on drop — just send their keys
      const attachments = files.map((f) => ({
        kind: "file",
        file_name: f.file.name,
        key: f.key,
      }));

      // Voice note is recorded, not dropped, so upload it now
      if (audioNote) {
        const type = audioNote.blob.type.split(";")[0] || "audio/webm";
        const name = type === "audio/mp4" ? "voice-note.m4a" : "voice-note.webm";
        const upload = await uploadFile(new File([audioNote.blob], name, { type }));
        attachments.push({ file_name: name, key: upload.data.key, kind: "audio" });
      }

      const res = await createRma({ ...form, attachments });
      setRmaNumber(res.data?.rma_number || "");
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
      warranty_status: "",
      warranty_expiry: "",
      issue_type: "",
      issue_description: "",
      pickup_same_as_profile: true,
      pickup_address_line1: "",
      pickup_city: "",
      pickup_state: "",
      pickup_pincode: "",
      pickup_phone: "",
    });
    setFiles([]);
    setAgreed(false);
    setVerified(null);
    removeAudioNote();
  };

  const canNext = () => {
    if (step === 0) {
      const pickupAddressOk = form.pickup_same_as_profile || pickupProblems(form).length === 0;
      const warrantyOk = verified?.warranty_status === "Under Warranty";
      if (verified?.has_open_rma) return false; // one open RMA per unit
      return warrantyOk && form.product_serial && form.issue_type && form.issue_description && pickupAddressOk;
    }
    if (step === 1) return true;
    return agreed;
  };

  if (submitted) {
    return (
      <DashboardLayout>
        <div className={`${styles.page} ${styles.successPage}`}>
          <div className={styles.card}>
            <div className={styles.success}>
              <div className={styles.checkCircle}>
                <CheckIcon />
              </div>
              <h3>RMA Submitted Successfully!</h3>
              {rmaNumber ? (
                <>
                  <p>Your RMA number is</p>
                  <div className={styles.rmaNum}>{rmaNumber}</div>
                </>
              ) : (
                <p>You can find it under My RMAs.</p>
              )}
              <p
                style={{
                  fontSize: "0.83rem",
                  color: "var(--text-muted)",
                  maxWidth: 340,
                }}
              >
                We will review your request and get back to you soon.
              </p>
              <div className={styles.successActions} style={{ marginTop: "1.5rem" }}>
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
              <div className={`${styles.step} ${i === step ? styles.active : i < step ? styles.done : ""}`}>
                <div className={styles.stepNum}>{i < step ? <CheckIcon /> : i + 1}</div>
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
                    <span className={styles.label}>Warranty</span>
                    <span
                      className={
                        verified.warranty_status === "Under Warranty" ? styles.warrantyOk : styles.warrantyExpired
                      }
                    >
                      {verified.warranty_status === "Under Warranty" ? "✅" : "⚠️"} {verified.warranty_status}
                    </span>
                  </div>
                  <div className={styles.verifyRowItem}>
                    <span className={styles.label}>Warranty Expiry</span>
                    <span className={styles.value}>{formatDate(verified.warranty_expiry)}</span>
                  </div>
                  {verified.has_open_rma && (
                    <div className={styles.issueWarning} role="alert">
                      {verified.open_rma_number ? (
                        <>
                          ⚠️ You already have an open RMA for this product:{" "}
                          <Link href={`/rmas/${verified.open_rma_number}`}>{verified.open_rma_number}</Link>. A new RMA
                          can be raised once it is resolved.
                        </>
                      ) : (
                        <>⚠️ This product already has an open RMA. A new one can be raised once it is resolved.</>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label>
                    Issue Type <span className={styles.req}>*</span>
                  </label>
                  <select className={styles.select} value={form.issue_type} onChange={set("issue_type")}>
                    <option value="">Select issue</option>
                    {ISSUE_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  {isChargable(form, verified) && (
                    <div className={styles.issueWarning}>
                      {form.issue_type === "Physical damage" && (
                        <div>
                          ⚠️ Physical damage is not covered under warranty. You can still submit this RMA — please
                          attach clear photos; it will be reviewed by our team and may be rejected.
                        </div>
                      )}
                      {verified?.warranty_status === "Out of Warranty" && (
                        <div>⚠️ This product is out of warranty.</div>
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
                <span className={styles.charCount}>{form.issue_description.length}/500</span>
              </div>

              <div className={styles.field}>
                <label>Audio Description</label>
                {!audioNote ? (
                  <button
                    type="button"
                    className={recording ? styles.btnRecordActive : styles.btnRecord}
                    onClick={recording ? stopRecording : startRecording}
                  >
                    {recording ? "■ Stop Recording" : "🎤 Record Voice Note"}
                  </button>
                ) : (
                  <div className={styles.audioPreview}>
                    <audio controls src={audioNote.url} />
                    <button type="button" className={styles.removeBtn} onClick={removeAudioNote}>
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
                    onChange={() => setForm((f) => ({ ...f, pickup_same_as_profile: true }))}
                  />
                  Same as my registered address
                  {form.pickup_same_as_profile && profileAddress && (
                    <span style={{ marginLeft: "0.4rem" }}>
                      — {profileAddress.address_line1}, {profileAddress.city}, {profileAddress.state}{" "}
                      {profileAddress.pincode}
                    </span>
                  )}
                </label>
                <label className={styles.checkRow}>
                  <input
                    type="radio"
                    name="pickup_address_choice"
                    checked={!form.pickup_same_as_profile}
                    onChange={() => setForm((f) => ({ ...f, pickup_same_as_profile: false }))}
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
                        {...ADDRESS_INPUT_PROPS}
                        onChange={set("pickup_address_line1")}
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
                        {...PINCODE_INPUT_PROPS}
                        onChange={(e) => {
                          set("pickup_pincode")(e);
                          pincodeLookup.onPincodeChange(e.target.value);
                        }}
                      />
                      <PincodeHint status={pincodeLookup.status} />
                    </div>
                    <div className={styles.field}>
                      <label>
                        City <span className={styles.req}>*</span>
                      </label>
                      <input
                        className={styles.input}
                        placeholder="City"
                        list="pickup-city-options"
                        value={form.pickup_city}
                        onChange={set("pickup_city")}
                      />
                      <CityOptions id="pickup-city-options" areas={pincodeLookup.areas} />
                    </div>
                    <div className={styles.field}>
                      <label>
                        State <span className={styles.req}>*</span>
                      </label>
                      <StateSelect
                        className={styles.input}
                        value={form.pickup_state}
                        onChange={set("pickup_state")}
                      />
                    </div>
                    <div className={styles.field}>
                      <label>
                        Contact Mobile <span className={styles.req}>*</span>
                      </label>
                      <input
                        className={styles.input}
                        type="tel"
                        placeholder="Mobile of the person at this address"
                        value={form.pickup_phone}
                        {...MOBILE_INPUT_PROPS}
                        onChange={set("pickup_phone")}
                      />
                    </div>
                  </div>
                )}
                {!form.pickup_same_as_profile &&
                  (form.pickup_address_line1 || form.pickup_pincode || form.pickup_phone) &&
                  (() => {
                    const problems = pickupProblems(form);
                    return problems.length ? (
                      <div className={styles.issueWarning} style={{ marginTop: "0.5rem" }}>
                        {problems.join(" · ")}
                      </div>
                    ) : null;
                  })()}
              </div>
            </div>
            <div className={styles.cardFooter}>
              <Link href="/rmas" className={styles.btnBack}>
                Cancel
              </Link>
              <button className={styles.btnNext} onClick={() => setStep(1)} disabled={!canNext()}>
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
              <p>Upload relevant files (Invoice, Images, Videos, etc.) — up to {MAX_FILES} files</p>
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
                <span>or click to browse · Max size: {UPLOAD_LIMITS_TEXT}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  style={{ display: "none" }}
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = "";
                  }}
                  accept="image/*,.pdf,.mp4,.mov"
                />
              </div>
              {fileError && <p className={styles.error}>{fileError}</p>}

              {files.length > 0 && (
                <div className={styles.fileList}>
                  {files.map((file) => (
                    <div key={file.id} className={styles.fileItem}>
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
                      <span className={styles.fileName}>
                        {file.file.name}
                        {file.status === "failed" && (
                          <span style={{ display: "block", fontSize: "0.72rem", color: "var(--status-rejected-text)", fontWeight: 400 }}>
                            {file.error || "Upload failed"}
                          </span>
                        )}
                      </span>
                      <span className={styles.fileSize}>
                        {file.status === "uploading"
                          ? "Uploading…"
                          : file.status === "failed"
                            ? ""
                            : formatBytes(file.file.size)}
                      </span>
                      {file.status === "failed" && (
                        <button
                          type="button"
                          className={styles.btnOutline}
                          style={{ padding: "0.2rem 0.6rem", fontSize: "0.75rem" }}
                          onClick={() => uploadItem(file.id, file.file)}
                        >
                          Retry
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.removeBtn}
                        aria-label={`Remove ${file.file.name}`}
                        onClick={() => removeFile(file.id)}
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
                    ["Warranty Status", form.warranty_status || "—"],
                    ["Warranty Expiry", form.warranty_expiry ? formatDate(form.warranty_expiry) : "—"],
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
                  {!form.pickup_same_as_profile && (
                    <div className={styles.reviewRow}>
                      <span className={styles.value}>Contact mobile: {form.pickup_phone}</span>
                    </div>
                  )}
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
                        <span className={styles.fileName}>{f.file.name}</span>
                        <span className={styles.fileSize}>{formatBytes(f.file.size)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {audioNote && (
                <div className={styles.reviewSection}>
                  <h4>Audio Description</h4>
                  <audio controls src={audioNote.url} style={{ width: "100%" }} />
                </div>
              )}

              <label className={styles.checkRow}>
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />I confirm that
                all information provided is accurate.
              </label>

              {error && <p className={styles.error}>{error}</p>}
            </div>
            <div className={styles.cardFooter}>
              <button className={styles.btnBack} onClick={() => setStep(1)}>
                ← Back
              </button>
              <button className={styles.btnNext} onClick={handleSubmit} disabled={!agreed || loading}>
                {loading ? "Submitting…" : "Submit RMA"}
              </button>
            </div>
          </div>
        )}
      </div>

      {scanning && <SerialScanner onDetected={handleScanned} onClose={() => setScanning(false)} />}
    </DashboardLayout>
  );
}
