"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { registerDealer } from "../../../../components/lib/api";
import styles from "../../../../styles/auth.module.scss";

function RegisterDetailsForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = sessionStorage.get("regToken");

  const [form, setForm] = useState({
    full_name: "",
    mobile: "",
    password: "",
    business_name: "",
    business_address: "",
    gst_number: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { message } = await registerDealer(token, form);
      setSuccess(message);
      setTimeout(() => router.push("/login?registered=true"), 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <div className={styles.logoIcon}>
            <span>A</span>
          </div>
          <span className={styles.logoName}>Aeidth</span>
          <span className={styles.logoTagline}>
            RMA &amp; Repair Management
          </span>
        </div>
        <h1 className={styles.title}>Complete Registration</h1>
        <p className={styles.subtitle}>Fill in your business details</p>
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.inputGroup}>
            <label>Full Name</label>
            <input
              className={styles.input}
              name="full_name"
              placeholder="John Doe"
              value={form.full_name}
              onChange={handleChange}
              required
            />
          </div>
          <div className={styles.inputGroup}>
            <label>Mobile Number</label>
            <input
              className={styles.input}
              name="mobile"
              placeholder="9876543210"
              value={form.mobile}
              onChange={handleChange}
            />
          </div>
          <div className={styles.inputGroup}>
            <label>Password</label>
            <input
              className={styles.input}
              name="password"
              type="password"
              placeholder="••••••••••"
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>
          <div className={styles.inputGroup}>
            <label>Business Name</label>
            <input
              className={styles.input}
              name="business_name"
              placeholder="Tech Repairs Pvt Ltd"
              value={form.business_name}
              onChange={handleChange}
            />
          </div>
          <div className={styles.inputGroup}>
            <label>Business Address</label>
            <input
              className={styles.input}
              name="business_address"
              placeholder="123 Main St, City"
              value={form.business_address}
              onChange={handleChange}
            />
          </div>
          <div className={styles.inputGroup}>
            <label>GST Number</label>
            <input
              className={styles.input}
              name="gst_number"
              placeholder="18AABCT1234H1Z0"
              value={form.gst_number}
              onChange={handleChange}
            />
          </div>
          {error && <p className={styles.error}>{error}</p>}
          {success && <p className={styles.success}>{success}</p>}
          <button className={styles.button} type="submit" disabled={loading}>
            {loading ? "Registering..." : "Complete Registration"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function RegisterDetailsPage() {
  return (
    <Suspense>
      <RegisterDetailsForm />
    </Suspense>
  );
}
