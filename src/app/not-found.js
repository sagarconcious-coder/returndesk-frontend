import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "1rem", background: "var(--bg)" }}>
      <div style={{ textAlign: "center", maxWidth: 420 }}>
        <h1 style={{ fontSize: "1.5rem", marginBottom: "0.5rem", color: "var(--text)" }}>Page not found</h1>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem" }}>
          The page you&apos;re looking for doesn&apos;t exist or has moved.
        </p>
        <Link href="/dashboard" style={{ color: "var(--primary)", fontWeight: 600 }}>
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
