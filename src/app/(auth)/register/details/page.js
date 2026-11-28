"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { registerDealer } from "../../../../components/lib/api";
import styles from "../../../../styles/auth.module.scss";
import { ADDRESS_INPUT_PROPS, PINCODE_INPUT_PROPS, MOBILE_INPUT_PROPS } from "../../../../components/lib/address";
import PasswordInput from "../../../../components/ui/PasswordInput";
import { StateSelect, CityOptions } from "../../../../components/ui/AddressFields";
import usePincodeAutofill from "../../../../components/hooks/usePincodeAutofill";

const digitsOnly = (v) => v.replace(/\D/g, "");

function SectionHead({ num, title, sub }) {
  return (
    <div className={styles.sectionHead}>
      <span className={styles.sectionNum}>{num}</span>
      <span className={styles.sectionTitle}>{title}</span>
      {sub && <span className={styles.sectionSub}>{sub}</span>}
    </div>
  );
}

const PINCODE_MESSAGES = {
  notfound: { className: "fieldError", text: "Pincode not found — enter city and state below." },
  error: { className: "fieldError", text: "Couldn't look up pincode — enter city and state below." },
};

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

  // Kept outside `form` so it is never sent to the API
  const [confirmPassword, setConfirmPassword] = useState("");
  // Which of city/state currently hold a value filled in from the pincode
  const [autoFilled, setAutoFilled] = useState({ city: false, state: false });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const setField = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const handleChange = (e) => {
    const { name, value } = e.target;
    setField(name, value);
    if (name === "city" || name === "state") setAutoFilled((a) => ({ ...a, [name]: false }));
  };

  const pincodeLookup = usePincodeAutofill({
    getCity: () => form.city,
    onFill: (fill) => {
      setForm((f) => ({ ...f, ...fill }));
      setAutoFilled((a) => ({ state: true, city: fill.city !== undefined ? true : a.city }));
    },
  });

  const handlePincodeChange = (e) => {
    const pincode = digitsOnly(e.target.value);
    setField("pincode", pincode);
    pincodeLookup.onPincodeChange(pincode);
  };

  const passwordsMismatch = confirmPassword && confirmPassword !== form.password;
  const passwordsMatch = confirmPassword && confirmPassword === form.password;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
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

  const pincodeMessage = PINCODE_MESSAGES[pincodeLookup.status];

  return (
    <div className={styles.container}>
      <div className={`${styles.card} ${token === "" ? "" : styles.cardWide}`}>
        <div className={styles.logo}>
          <Image src="/logo.png" alt="Aeidth" width={56} height={56} />
          <span className={styles.logoTagline}>RMA &amp; Repair Management</span>
        </div>
        {token === "" ? (
          <>
            <h1 className={styles.title}>Verification required</h1>
            <p className={styles.subtitle}>
              Your email verification has expired or is missing. Please verify
              your email again to continue.
            </p>
            <Link href="/register" className={styles.button} style={{ textAlign: "center" }}>
              Start Registration
            </Link>
          </>
        ) : (
          <>
            <h1 className={styles.title}>Complete your registration</h1>
            <p className={styles.subtitle}>
              Tell us about you and your business — it takes about a minute.
            </p>
            <form className={styles.form} onSubmit={handleSubmit} autoComplete="off">
              {/* ── 1. Account ─────────────────────────────── */}
              <section className={styles.section}>
                <SectionHead num="1" title="Your account" />
                <div className={styles.grid}>
                  <div className={styles.inputGroup}>
                    <label htmlFor="full_name">Full name</label>
                    <input
                      id="full_name"
                      className={styles.input}
                      name="full_name"
                      placeholder="John Doe"
                      value={form.full_name}
                      onChange={handleChange}
                      autoComplete="name"
                      required
                    />
                  </div>
                  <div className={styles.inputGroup}>
                    <label htmlFor="mobile">Mobile number</label>
                    <input
                      id="mobile"
                      className={styles.input}
                      name="mobile"
                      {...MOBILE_INPUT_PROPS}
                      type="tel"
                      placeholder="9876543210"
                      value={form.mobile}
                      onChange={(e) => setField("mobile", digitsOnly(e.target.value))}
                      autoComplete="tel-national"
                    />
                  </div>
                  <div className={styles.inputGroup}>
                    <label htmlFor="password">Password</label>
                    <PasswordInput
                      id="password"
                      name="password"
                      placeholder="Create a password"
                      value={form.password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <div className={styles.inputGroup}>
                    <label htmlFor="confirm_password">Confirm password</label>
                    <PasswordInput
                      id="confirm_password"
                      name="confirm_password"
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                    {passwordsMismatch && (
                      <span className={styles.fieldError}>Passwords do not match</span>
                    )}
                    {passwordsMatch && <span className={styles.fieldOk}>✓ Passwords match</span>}
                  </div>
                </div>
              </section>

              {/* ── 2. Business ────────────────────────────── */}
              <section className={styles.section}>
                <SectionHead num="2" title="Business" />
                <div className={styles.grid}>
                  <div className={styles.inputGroup}>
                    <label htmlFor="business_name">Business name</label>
                    <input
                      id="business_name"
                      className={styles.input}
                      name="business_name"
                      placeholder="Tech Repairs Pvt Ltd"
                      value={form.business_name}
                      onChange={handleChange}
                      autoComplete="organization"
                    />
                  </div>
                  <div className={styles.inputGroup}>
                    <label htmlFor="gst_number">
                      GST number <span className={styles.optional}>(optional)</span>
                    </label>
                    <input
                      id="gst_number"
                      className={styles.input}
                      name="gst_number"
                      placeholder="18AABCT1234H1Z0"
                      value={form.gst_number}
                      onChange={(e) => setField("gst_number", e.target.value.toUpperCase())}
                      maxLength={15}
                    />
                  </div>
                </div>
              </section>

              {/* ── 3. Address ─────────────────────────────── */}
              <section className={styles.section}>
                <SectionHead num="3" title="Address" sub="Enter pincode — city & state fill in automatically" />
                <div className={`${styles.grid} ${styles.grid3}`}>
                  <div className={`${styles.inputGroup} ${styles.full}`}>
                    <label htmlFor="address_line1">Address line</label>
                    <input
                      id="address_line1"
                      className={styles.input}
                      name="address_line1"
                      {...ADDRESS_INPUT_PROPS}
                      placeholder="Shop / house no., street, area"
                      value={form.address_line1}
                      onChange={handleChange}
                      autoComplete="street-address"
                      required
                    />
                  </div>

                  <div className={styles.inputGroup}>
                    <label htmlFor="pincode">Pincode</label>
                    <div className={styles.inputWrap}>
                      <input
                        id="pincode"
                        className={styles.input}
                        name="pincode"
                        {...PINCODE_INPUT_PROPS}
                        placeholder="400001"
                        value={form.pincode}
                        onChange={handlePincodeChange}
                        autoComplete="postal-code"
                        required
                      />
                      <span className={styles.inputStatus} aria-hidden="true">
                        {pincodeLookup.status === "loading" && <span className={styles.spinner} />}
                        {pincodeLookup.status === "found" && (
                          <svg
                            className={styles.statusOk}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        )}
                      </span>
                    </div>
                    {pincodeMessage && (
                      <span className={styles[pincodeMessage.className]}>{pincodeMessage.text}</span>
                    )}
                  </div>

                  <div className={styles.inputGroup}>
                    <div className={styles.labelRow}>
                      <label htmlFor="city">City</label>
                      {autoFilled.city && form.city && <span className={styles.autoTag}>Auto-filled</span>}
                    </div>
                    <input
                      id="city"
                      className={styles.input}
                      name="city"
                      list="register-city-options"
                      placeholder="Mumbai"
                      value={form.city}
                      onChange={handleChange}
                      autoComplete="off"
                      required
                    />
                    <CityOptions id="register-city-options" areas={pincodeLookup.areas} />
                  </div>

                  <div className={styles.inputGroup}>
                    <div className={styles.labelRow}>
                      <label htmlFor="state">State</label>
                      {autoFilled.state && form.state && <span className={styles.autoTag}>Auto-filled</span>}
                    </div>
                    <StateSelect
                      id="state"
                      className={styles.input}
                      name="state"
                      value={form.state}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
              </section>

              {error && <p className={styles.error}>{error}</p>}
              {success && <p className={styles.success}>{success}</p>}
              <button className={styles.button} type="submit" disabled={loading || !!success}>
                {loading ? "Registering…" : "Complete Registration"}
              </button>
            </form>
            <p className={styles.footer}>
              Already have an account? <Link href="/login">Sign in</Link>
            </p>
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
