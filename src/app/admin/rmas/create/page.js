"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DashboardLayout from "../../../../components/ui/DashboardLayout";
import ADMIN_NAV, { ADMIN_PAGE_TITLES } from "../../../../components/ui/adminNav";
import { createAdminRma, getAdminDealers } from "../../../../components/lib/api";
import {
  ADDRESS_INPUT_PROPS,
  PINCODE_INPUT_PROPS,
  MOBILE_INPUT_PROPS,
  addressProblems,
  normalizeIndianMobile,
} from "../../../../components/lib/address";
import { StateSelect, CityOptions, PincodeHint } from "../../../../components/ui/AddressFields";
import usePincodeAutofill from "../../../../components/hooks/usePincodeAutofill";
import styles from "../../../rmas/create/page.module.scss";

// Same list as the dealer's RMA form
const ISSUE_TYPES = [
  "Not powering on (no LED is on)",
  "Red LED is always on",
  "Fan is not working",
  "Overheating",
  "Charging error",
  "Physical damage",
  "Display issue",
  "Communication fault",
  "Other",
];

const EMPTY_FORM = {
  dealer_id: "",
  product_serial: "",
  issue_type: "",
  issue_description: "",
  pickup_same_as_profile: true,
  pickup_address_line1: "",
  pickup_city: "",
  pickup_state: "",
  pickup_pincode: "",
  pickup_phone: "",
};

const pickupProblems = (form) => [
  ...addressProblems({
    address_line1: form.pickup_address_line1,
    city: form.pickup_city,
    state: form.pickup_state,
    pincode: form.pickup_pincode,
  }),
  ...(normalizeIndianMobile(form.pickup_phone) ? [] : ["Contact mobile must be a valid 10-digit number"]),
];

const dealerLabel = (d) => `${d.business_name} — ${d.full_name}${d.mobile ? ` (${d.mobile})` : ""}`;

// An admin raises an RMA for a dealer who couldn't. The API runs the dealer form's checks
// (registered in-warranty unit, one open RMA per unit, shippable pickup address) and
// approves it straight away. No photos here — the dealer can add them from their RMA page.
export default function AdminCreateRmaPage() {
  const router = useRouter();
  const [dealers, setDealers] = useState([]);
  const [dealersError, setDealersError] = useState("");
  const [dealerSearch, setDealerSearch] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getAdminDealers("ACTIVE")
      .then((res) => setDealers(res.data || []))
      .catch((err) => setDealersError(err.message || "Couldn't load dealers"));
  }, []);

  const filteredDealers = useMemo(() => {
    const q = dealerSearch.trim().toLowerCase();
    if (!q) return dealers;
    return dealers.filter((d) =>
      [d.business_name, d.full_name, d.mobile, d.email, d.city].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [dealers, dealerSearch]);

  const dealer = dealers.find((d) => d.id === form.dealer_id) || null;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const pincodeLookup = usePincodeAutofill({
    getCity: () => form.pickup_city,
    onFill: ({ state, city }) =>
      setForm((f) => ({
        ...f,
        pickup_state: state,
        ...(city !== undefined && { pickup_city: city }),
      })),
  });

  const pickupOk = form.pickup_same_as_profile || pickupProblems(form).length === 0;
  const canSubmit =
    !!form.dealer_id &&
    !!form.product_serial.trim() &&
    !!form.issue_type &&
    !!form.issue_description.trim() &&
    pickupOk &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    if (!window.confirm(`Raise and approve an RMA for ${dealer?.business_name || "this dealer"}?`)) return;
    setSubmitting(true);
    setError("");
    try {
      const custom = !form.pickup_same_as_profile;
      const res = await createAdminRma({
        dealer_id: form.dealer_id,
        product_serial: form.product_serial.trim(),
        issue_type: form.issue_type,
        issue_description: form.issue_description.trim(),
        pickup_same_as_profile: form.pickup_same_as_profile,
        ...(custom && {
          pickup_address_line1: form.pickup_address_line1.trim(),
          pickup_city: form.pickup_city.trim(),
          pickup_state: form.pickup_state,
          pickup_pincode: form.pickup_pincode.trim(),
          pickup_phone: normalizeIndianMobile(form.pickup_phone),
        }),
      });
      router.push(`/admin/rmas/${res.data.rma_number}`);
    } catch (err) {
      setError(err.message || "Couldn't create the RMA");
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      nav={ADMIN_NAV}
      pageTitles={ADMIN_PAGE_TITLES}
      fallbackTitle="Admin"
      logoutPath="/admin/login"
      nameStorageKey="adminName"
      defaultName="Admin"
    >
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h3>New RMA for a Dealer</h3>
            <p>
              For a dealer who can&apos;t raise it themselves. It is approved as soon as you create it, and the dealer
              is notified. The dealer can add photos later from their RMA page.
            </p>
          </div>

          <div className={styles.cardBody}>
            {/* Dealer */}
            <div className={styles.field}>
              <label>
                Dealer <span className={styles.req}>*</span>
              </label>
              <input
                className={styles.input}
                placeholder="Search by business, name, mobile, email or city"
                value={dealerSearch}
                onChange={(e) => setDealerSearch(e.target.value)}
              />
              <select
                className={styles.select}
                style={{ marginTop: "0.5rem" }}
                value={form.dealer_id}
                onChange={set("dealer_id")}
              >
                <option value="">
                  {dealers.length ? `Select dealer (${filteredDealers.length} shown)` : "Loading dealers…"}
                </option>
                {/* keep the chosen dealer selectable even when the search hides it */}
                {dealer && !filteredDealers.includes(dealer) && <option value={dealer.id}>{dealerLabel(dealer)}</option>}
                {filteredDealers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {dealerLabel(d)}
                  </option>
                ))}
              </select>
              {dealersError && <div className={styles.issueWarning}>{dealersError}</div>}
              {dealer && (
                <small style={{ display: "block", marginTop: "0.4rem", color: "var(--text-muted)" }}>
                  {dealer.address_line1}, {dealer.city}, {dealer.state} {dealer.pincode} · {dealer.mobile || "no mobile"}{" "}
                  · {dealer.email}
                </small>
              )}
            </div>

            {/* Product + issue */}
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label>
                  Charger Serial Number <span className={styles.req}>*</span>
                </label>
                <input
                  className={styles.input}
                  placeholder="e.g. CC5825BAGIB0100128"
                  value={form.product_serial}
                  onChange={(e) => setForm((f) => ({ ...f, product_serial: e.target.value.toUpperCase() }))}
                />
              </div>
              <div className={styles.field}>
                <label>
                  Issue Type <span className={styles.req}>*</span>
                </label>
                <select className={styles.select} value={form.issue_type} onChange={set("issue_type")}>
                  <option value="">Select issue</option>
                  {ISSUE_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.field}>
              <label>
                Issue Description <span className={styles.req}>*</span>
              </label>
              <textarea
                className={styles.textarea}
                placeholder="Describe the issue as the dealer reported it…"
                value={form.issue_description}
                onChange={set("issue_description")}
                maxLength={500}
              />
              <span className={styles.charCount}>{form.issue_description.length}/500</span>
            </div>

            {/* Pickup address */}
            <div className={styles.field}>
              <label>
                Pickup Address <span className={styles.req}>*</span>
              </label>
              <label className={styles.checkRow}>
                <input
                  type="radio"
                  name="pickup_address_choice"
                  checked={form.pickup_same_as_profile}
                  onChange={() => setForm((f) => ({ ...f, pickup_same_as_profile: true }))}
                />
                Dealer&apos;s registered address
              </label>
              <label className={styles.checkRow}>
                <input
                  type="radio"
                  name="pickup_address_choice"
                  checked={!form.pickup_same_as_profile}
                  onChange={() => setForm((f) => ({ ...f, pickup_same_as_profile: false }))}
                />
                A different pickup address
              </label>

              {!form.pickup_same_as_profile && (
                <div className={styles.formGrid} style={{ marginTop: "0.75rem" }}>
                  <div className={styles.field}>
                    <label>
                      Address Line <span className={styles.req}>*</span>
                    </label>
                    <input
                      className={styles.input}
                      placeholder="Street, building, area"
                      value={form.pickup_address_line1}
                      {...ADDRESS_INPUT_PROPS}
                      onChange={set("pickup_address_line1")}
                    />
                  </div>
                  <div className={styles.field}>
                    <label>
                      Pincode <span className={styles.req}>*</span>
                    </label>
                    <input
                      className={styles.input}
                      placeholder="Pincode"
                      value={form.pickup_pincode}
                      {...PINCODE_INPUT_PROPS}
                      onChange={(e) => {
                        set("pickup_pincode")(e);
                        pincodeLookup.onPincodeChange(e.target.value);
                      }}
                    />
                    <PincodeHint status={pincodeLookup.status} />
                  </div>
                  <div className={styles.field}>
                    <label>
                      City <span className={styles.req}>*</span>
                    </label>
                    <input
                      className={styles.input}
                      placeholder="City"
                      list="admin-pickup-city-options"
                      value={form.pickup_city}
                      onChange={set("pickup_city")}
                    />
                    <CityOptions id="admin-pickup-city-options" areas={pincodeLookup.areas} />
                  </div>
                  <div className={styles.field}>
                    <label>
                      State <span className={styles.req}>*</span>
                    </label>
                    <StateSelect className={styles.input} value={form.pickup_state} onChange={set("pickup_state")} />
                  </div>
                  <div className={styles.field}>
                    <label>
                      Contact Mobile <span className={styles.req}>*</span>
                    </label>
                    <input
                      className={styles.input}
                      type="tel"
                      placeholder="Mobile of the person at this address"
                      value={form.pickup_phone}
                      {...MOBILE_INPUT_PROPS}
                      onChange={set("pickup_phone")}
                    />
                  </div>
                </div>
              )}
              {!form.pickup_same_as_profile &&
                (form.pickup_address_line1 || form.pickup_pincode || form.pickup_phone) &&
                !pickupOk && (
                  <div className={styles.issueWarning} style={{ marginTop: "0.5rem" }}>
                    {pickupProblems(form).join(" · ")}
                  </div>
                )}
            </div>

            {error && (
              <div className={styles.issueWarning} role="alert">
                {error}
              </div>
            )}
          </div>

          <div className={styles.cardFooter}>
            <Link href="/admin/rmas" className={styles.btnBack}>
              Cancel
            </Link>
            <button className={styles.btnNext} onClick={handleSubmit} disabled={!canSubmit}>
              {submitting ? "Creating…" : "Create & Approve RMA"}
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
