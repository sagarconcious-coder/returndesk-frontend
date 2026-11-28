"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "../../components/ui/DashboardLayout";
import {
  getProfile,
  updateProfile,
  changePassword,
} from "../../components/lib/api";
import { removeToken } from "../../components/hooks/useAuth";
import { disconnectSocket } from "../../components/lib/socket";
import styles from "./page.module.scss";
import { ADDRESS_INPUT_PROPS, PINCODE_INPUT_PROPS, MOBILE_INPUT_PROPS } from "../../components/lib/address";
import { StateSelect, CityOptions, PincodeHint } from "../../components/ui/AddressFields";
import usePincodeAutofill from "../../components/hooks/usePincodeAutofill";

function EyeIcon({ open }) {
  return open ? (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const pincodeLookup = usePincodeAutofill({
    getCity: () => profile?.city,
    onFill: (fill) => setProfile((p) => ({ ...p, ...fill })),
  });

  const [pwd, setPwd] = useState({ current: "", new: "", confirm: "" });
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdErr, setPwdErr] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const [showPwd, setShowPwd] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  useEffect(() => {
    getProfile()
      .then((r) => {
        setProfile(r.data);
        setLoadError("");
      })
      .catch(() =>
        setLoadError("Couldn't load your profile. Please try again."),
      )
      .finally(() => setLoading(false));
  }, []);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    setSavingProfile(true);
    try {
      const res = await updateProfile(profile);
      // Show what the server actually stored (it normalises e.g. the mobile number)
      const saved = res?.data || profile;
      setProfile((p) => ({ ...p, ...saved }));
      localStorage.setItem("dealerName", saved.name);
      // Let the header (DashboardLayout) pick up the new name right away
      window.dispatchEvent(new CustomEvent("profile:name-changed", { detail: saved.name }));
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileErr(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdMsg("");
    setPwdErr("");
    if (pwd.new.length < 8) {
      setPwdErr("New password must be at least 8 characters.");
      return;
    }
    if (pwd.new !== pwd.confirm) {
      setPwdErr("Passwords do not match.");
      return;
    }
    setSavingPwd(true);
    try {
      await changePassword({
        current_password: pwd.current,
        new_password: pwd.new,
      });
      setPwd({ current: "", new: "", confirm: "" });
      // Changing the password revokes every existing session (incl. this one),
      // so send the dealer back to log in with the new password.
      setPwdMsg("Password changed successfully. Please log in again…");
      setTimeout(() => {
        removeToken();
        disconnectSocket();
        router.push("/login");
      }, 1500);
    } catch (err) {
      setPwdErr(err.message);
    } finally {
      setSavingPwd(false);
    }
  };

  const togglePwd = (key) => setShowPwd((s) => ({ ...s, [key]: !s[key] }));

  if (loading) {
    return (
      <DashboardLayout>
        <div className={styles.page}>
          <div className={styles.header}>
            <h2>Profile</h2>
          </div>
          <div style={{ padding: "2rem", color: "var(--text-muted)" }}>
            Loading…
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (loadError || !profile) {
    return (
      <DashboardLayout>
        <div className={styles.page}>
          <div className={styles.header}>
            <h2>Profile</h2>
          </div>
          <div
            style={{ padding: "2rem", color: "var(--text-muted)" }}
            role="alert"
          >
            {loadError || "Couldn't load your profile. Please try again."}
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className={styles.page}>
        <div className={styles.header}>
          <h2>Profile</h2>
        </div>

        <div className={styles.grid}>
          {/* Dealer Info */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Dealer Information</h3>
            </div>
            <form onSubmit={handleProfileSave}>
              <div className={styles.cardBody}>
                <div className={styles.inputRow}>
                  <div className={styles.field}>
                    <label>Full Name</label>
                    <input
                      className={styles.input}
                      value={profile.name || ""}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, name: e.target.value }))
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Business Name</label>
                    <input
                      className={styles.input}
                      value={profile.business_name || ""}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          business_name: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Email Address</label>
                  <input
                    className={styles.input}
                    type="email"
                    value={profile.email || ""}
                    disabled
                  />
                </div>
                <div className={styles.field}>
                  <label>GST Number</label>
                  <input
                    className={styles.input}
                    value={profile.gst_number || "—"}
                    disabled
                    title="Contact support to change your GST number"
                  />
                </div>
                <div className={styles.field}>
                  <label>Phone Number</label>
                  <input
                    className={styles.input}
                    value={profile.mobile || ""}
                    {...MOBILE_INPUT_PROPS}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, mobile: e.target.value }))
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label>Address Line</label>
                  <input
                    className={styles.input}
                    value={profile.address_line1 || ""}
                    {...ADDRESS_INPUT_PROPS}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        address_line1: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label>Pincode</label>
                  <input
                    className={styles.input}
                    value={profile.pincode || ""}
                    {...PINCODE_INPUT_PROPS}
                    onChange={(e) => {
                      const pincode = e.target.value;
                      setProfile((p) => ({ ...p, pincode }));
                      pincodeLookup.onPincodeChange(pincode);
                    }}
                  />
                  <PincodeHint status={pincodeLookup.status} />
                </div>
                <div className={styles.inputRow}>
                  <div className={styles.field}>
                    <label>City</label>
                    <input
                      className={styles.input}
                      list="profile-city-options"
                      value={profile.city || ""}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, city: e.target.value }))
                      }
                    />
                    <CityOptions id="profile-city-options" areas={pincodeLookup.areas} />
                  </div>
                  <div className={styles.field}>
                    <label>State</label>
                    <StateSelect
                      className={styles.input}
                      value={profile.state || ""}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, state: e.target.value }))
                      }
                    />
                  </div>
                </div>

                {profileMsg && (
                  <div className={styles.success}>{profileMsg}</div>
                )}
                {profileErr && <div className={styles.error}>{profileErr}</div>}
              </div>
              <div className={styles.cardFooter}>
                <button
                  className={styles.btnPrimary}
                  type="submit"
                  disabled={savingProfile}
                >
                  {savingProfile ? "Saving…" : "Update Profile"}
                </button>
              </div>
            </form>
          </div>

          {/* Change Password */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Change Password</h3>
            </div>
            <form onSubmit={handlePasswordChange}>
              <div className={styles.cardBody}>
                {["current", "new", "confirm"].map((key) => (
                  <div key={key} className={styles.field}>
                    <label>
                      {key === "current"
                        ? "Current Password"
                        : key === "new"
                          ? "New Password"
                          : "Confirm New Password"}
                    </label>
                    <div className={styles.passwordField}>
                      <input
                        className={styles.input}
                        type={showPwd[key] ? "text" : "password"}
                        placeholder="••••••••••"
                        value={pwd[key]}
                        onChange={(e) =>
                          setPwd((p) => ({ ...p, [key]: e.target.value }))
                        }
                        style={{ paddingRight: "2.5rem" }}
                        required
                      />
                      <button
                        type="button"
                        className={styles.togglePwd}
                        onClick={() => togglePwd(key)}
                      >
                        <EyeIcon open={showPwd[key]} />
                      </button>
                    </div>
                  </div>
                ))}
                {pwdMsg && <div className={styles.success}>{pwdMsg}</div>}
                {pwdErr && <div className={styles.error}>{pwdErr}</div>}
              </div>
              <div className={styles.cardFooter}>
                <button
                  className={styles.btnPrimary}
                  type="submit"
                  disabled={savingPwd}
                >
                  {savingPwd ? "Changing…" : "Change Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
