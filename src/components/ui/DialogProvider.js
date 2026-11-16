"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import styles from "./Dialog.module.scss";

// In-app replacement for window.prompt / window.confirm.
//   const { prompt, confirm } = useDialog();
//   const reason = await prompt({ title: "Reject RMA", label: "Reason", required: true }); // string | null
//   const ok = await confirm({ title: "Mark unrepairable?", message: "...", danger: true }); // boolean
const DialogContext = createContext({
  prompt: async () => null,
  confirm: async () => false,
});

export function useDialog() {
  return useContext(DialogContext);
}

export default function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null); // { kind, options, resolve }
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const open = useCallback(
    (kind, options) =>
      new Promise((resolve) => {
        setValue(options.defaultValue || "");
        setError("");
        setDialog({ kind, options, resolve });
      }),
    [],
  );

  const prompt = useCallback((options = {}) => open("prompt", options), [open]);
  const confirm = useCallback((options = {}) => open("confirm", options), [open]);

  const close = useCallback(
    (result) => {
      dialog?.resolve(result);
      setDialog(null);
    },
    [dialog],
  );

  const cancelResult = dialog?.kind === "prompt" ? null : false;

  const submit = (e) => {
    e.preventDefault();
    if (dialog.kind === "prompt") {
      const trimmed = value.trim();
      if (dialog.options.required && !trimmed) {
        setError(`${dialog.options.label || "This field"} is required`);
        return;
      }
      close(trimmed);
    } else {
      close(true);
    }
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e) => e.key === "Escape" && close(cancelResult);
    window.addEventListener("keydown", onKey);
    inputRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, close, cancelResult]);

  const o = dialog?.options || {};

  return (
    <DialogContext.Provider value={{ prompt, confirm }}>
      {children}
      {dialog && (
        <div className={styles.backdrop} onMouseDown={(e) => e.target === e.currentTarget && close(cancelResult)}>
          <form className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="dialog-title" onSubmit={submit}>
            <h3 id="dialog-title" className={styles.title}>
              {o.title || (dialog.kind === "prompt" ? "Enter a value" : "Are you sure?")}
            </h3>
            {o.message && <p className={styles.message}>{o.message}</p>}

            {dialog.kind === "prompt" && (
              <label className={styles.field}>
                {o.label && (
                  <span>
                    {o.label}
                    {o.required ? " *" : " (optional)"}
                  </span>
                )}
                {o.multiline ? (
                  <textarea
                    ref={inputRef}
                    className={styles.input}
                    rows={3}
                    placeholder={o.placeholder}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                ) : (
                  <input
                    ref={inputRef}
                    className={styles.input}
                    placeholder={o.placeholder}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                )}
                {error && <span className={styles.error}>{error}</span>}
              </label>
            )}

            <div className={styles.actions}>
              <button type="button" className={styles.btnSecondary} onClick={() => close(cancelResult)}>
                {o.cancelLabel || "Cancel"}
              </button>
              <button
                type="submit"
                className={o.danger ? styles.btnDanger : styles.btnPrimary}
                ref={dialog.kind === "confirm" ? inputRef : undefined}
              >
                {o.confirmLabel || "OK"}
              </button>
            </div>
          </form>
        </div>
      )}
    </DialogContext.Provider>
  );
}
