"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import styles from "./Snackbar.module.scss";

const SnackbarContext = createContext({ showSnackbar: () => {} });

export function useSnackbar() {
  return useContext(SnackbarContext);
}

let nextId = 0;

export default function SnackbarProvider({ children }) {
  const [snackbars, setSnackbars] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setSnackbars((prev) => prev.filter((s) => s.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const showSnackbar = useCallback(
    (message, { type = "info", duration = 4000 } = {}) => {
      const id = nextId++;
      setSnackbars((prev) => [...prev, { id, message, type }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), duration)
      );
      return id;
    },
    [dismiss]
  );

  return (
    <SnackbarContext.Provider value={{ showSnackbar }}>
      {children}
      <div className={styles.container}>
        {snackbars.map((s) => (
          <div
            key={s.id}
            className={`${styles.snackbar} ${styles[s.type] || ""}`}
            role="status"
            onClick={() => dismiss(s.id)}
          >
            {s.message}
          </div>
        ))}
      </div>
    </SnackbarContext.Provider>
  );
}
