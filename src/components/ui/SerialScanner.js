"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./SerialScanner.module.scss";

// Full-screen camera overlay that scans a QR code or barcode and returns the
// decoded text via onDetected. Loads @zxing/browser lazily since it touches
// browser-only APIs (camera, canvas) that don't exist during SSR.
export default function SerialScanner({ onDetected, onClose }) {
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let stream = null;

    // Acquire the camera stream ourselves (plain getUserMedia) rather than
    // letting @zxing/browser's decodeFromVideoDevice pick the device — that
    // path goes through ImageCapture/setPhotoOptions, which throws on some
    // Android/Chrome camera stacks that don't support the photo capabilities
    // it tries to configure. Feeding it a stream directly skips that call.
    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromStream(
          stream,
          videoRef.current,
          (result) => {
            if (cancelled) return;
            if (result) {
              controlsRef.current?.stop();
              onDetected(result.getText());
            }
          },
        );
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
      } catch (err) {
        if (!cancelled) {
          setError(
            err.name === "NotAllowedError"
              ? "Camera permission denied. Please allow camera access to scan."
              : "Unable to access camera on this device.",
          );
        }
      }
    };

    start();
    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onDetected]);

  return (
    <div className={styles.overlay}>
      <div className={styles.header}>
        <span>Scan Serial Number</span>
        <button type="button" className={styles.closeBtn} onClick={onClose}>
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

      {error ? (
        <div className={styles.errorState}>{error}</div>
      ) : (
        <div className={styles.videoWrap}>
          <video ref={videoRef} className={styles.video} muted playsInline />
          <div className={styles.frame} />
        </div>
      )}

      <p className={styles.hint}>
        Align the QR code or barcode within the frame
      </p>
    </div>
  );
}
