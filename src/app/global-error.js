"use client";

// Last-resort fallback when the root layout itself fails — it replaces the whole
// document, so it renders its own <html>/<body> and uses plain inline styles.
export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#0f172a",
          color: "#e2e8f0",
          padding: "1rem",
        }}
      >
        <div style={{ textAlign: "center", maxWidth: 420 }}>
          <h1 style={{ fontSize: "1.4rem", marginBottom: "0.5rem" }}>Something went wrong</h1>
          <p style={{ color: "#94a3b8", marginBottom: "1.25rem" }}>The app failed to load. Please try again.</p>
          <button
            type="button"
            onClick={() => reset()}
            style={{ background: "#2563eb", color: "#fff", border: 0, borderRadius: 8, padding: "0.6rem 1.2rem", cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
