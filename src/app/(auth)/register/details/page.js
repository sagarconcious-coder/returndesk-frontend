"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { registerDealer } from "../../../../components/lib/api";
import styles from "../../../../styles/auth.module.scss";
import { ADDRESS_INPUT_PROPS, PINCODE_INPUT_PROPS, MOBILE_INPUT_PROPS } from "../../../../components/lib/address";

function RegisterDetailsForm() {
  const router = useRouter();
  const [token, setToken] = useState(null); // null = not read yet, "" = missing

  useEffect(() => {
    setToken(sessionStorage.getItem("regToken") || "");
  }, []);

  const [form, setForm] = useState({
    full_name: "",
    mobile: "",
    password: "",
    business_name: "",
    address_line1: "",
    city: "",
    state: "",
    pincode: "",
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
      sessionStorage.removeItem("regToken");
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
          <Image src="/logo.png" alt="Aeidth" width={64} height={64} />
          <span className={styles.logoTagline}>
            RMA &amp; Repair Management
          </span>
        </div>
        {token === "" ? (
          <>
            <h1 className={styles.title}>Verification required</h1>
            <p className={styles.subtitle}>
              Your email verification has expired or is missing. Please verify
              your email again to continue.
            </p>
            <Link
              href="/register"
              className={styles.button}
              style={{ textAlign: "center" }}
            >
              Start Registration
            </Link>
          </>
        ) : (
          <>
            <h1 className={styles.title}>Complete Registration</h1>
            <p className={styles.subtitle}>Fill in your business details</p>
            <form
              className={styles.form}
              onSubmit={handleSubmit}
              autoComplete="off"
            >
              <div className={styles.inputGroup}>
                <label>Full Name</label>
                <input
                  className={styles.input}
                  name="full_name"
                  placeholder="John Doe"
                  value={form.full_name}
                  onChange={handleChange}
                  autoComplete="off"
                  required
                />
              </div>
              <div className={styles.inputGroup}>
                <label>Mobile Number</label>
                <input
                  className={styles.input}
                  name="mobile"
                  {...MOBILE_INPUT_PROPS}
                  type="tel"
                  placeholder="9876543210"
                  value={form.mobile}
                  onChange={handleChange}
                  autoComplete="off"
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
                  autoComplete="new-password"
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
                  autoComplete="off"
                />
              </div>
              <div className={styles.inputGroup}>
                <label>Address Line</label>
                <input
                  className={styles.input}
                  name="address_line1"
                  {...ADDRESS_INPUT_PROPS}
                  placeholder="123 Main St"
                  value={form.address_line1}
                  onChange={handleChange}
                  autoComplete="off"
                  required
                />
              </div>
              <div className={styles.inputGroup}>
                <label>City</label>
                <input
                  className={styles.input}
                  name="city"
                  placeholder="Mumbai"
                  value={form.city}
                  onChange={handleChange}
                  autoComplete="off"
                  required
                />
              </div>
              <div className={styles.inputGroup}>
                <label>State</label>
                <input
                  className={styles.input}
                  name="state"
                  placeholder="Maharashtra"
                  value={form.state}
                  onChange={handleChange}
                  autoComplete="off"
                  required
                />
              </div>
              <div className={styles.inputGroup}>
                <label>Pincode</label>
                <input
                  className={styles.input}
                  name="pincode"
                  {...PINCODE_INPUT_PROPS}
                  placeholder="400001"
                  value={form.pincode}
                  onChange={handleChange}
                  autoComplete="off"
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <label>GST Number (optional)</label>
                <input
                  className={styles.input}
                  name="gst_number"
                  placeholder="18AABCT1234H1Z0"
                  value={form.gst_number}
                  onChange={handleChange}
                  autoComplete="off"
                />
              </div>
              {error && <p className={styles.error}>{error}</p>}
              {success && <p className={styles.success}>{success}</p>}
              <button
                className={styles.button}
                type="submit"
                disabled={loading}
              >
                {loading ? "Registering..." : "Complete Registration"}
              </button>
            </form>
          </>
        )}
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
