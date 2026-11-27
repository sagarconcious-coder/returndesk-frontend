"use client";

import { useEffect } from "react";

// Shown when a page throws while rendering, instead of a blank screen.
export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: "1rem" }}>
      <div style={{ textAlign: "center", maxWidth: 420 }}>
        <h1 style={{ fontSize: "1.4rem", marginBottom: "0.5rem", color: "var(--text)" }}>Something went wrong</h1>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem" }}>
          This page hit an unexpected error. Try again, or reload the page.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            background: "var(--primary)",
            color: "#fff",
            border: 0,
            borderRadius: 8,
            padding: "0.6rem 1.2rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </div>
    </main>
  );
}
