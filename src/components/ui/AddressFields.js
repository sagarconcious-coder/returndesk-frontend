"use client";

import { INDIA_STATES } from "../lib/indiaStates";

// <select> of Indian states/UTs. Pass className/style/onChange like a normal <select>.
// A saved value that isn't in the list (old spelling, typo) is still shown as-is,
// so editing an existing address never silently blanks the state.
export function StateSelect({ value, placeholder = "Select state", ...props }) {
  const known = !value || INDIA_STATES.includes(value);
  return (
    <select value={value || ""} {...props}>
      <option value="" disabled>
        {placeholder}
      </option>
      {!known && <option value={value}>{value}</option>}
      {INDIA_STATES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}

// Suggestions for the City input (<input list={id}>) after a pincode lookup
export function CityOptions({ id, areas }) {
  if (!areas?.length) return null;
  return (
    <datalist id={id}>
      {areas.map((a) => (
        <option key={a} value={a} />
      ))}
    </datalist>
  );
}

const HINTS = {
  loading: "Looking up pincode…",
  notfound: "Pincode not found — please enter city and state yourself.",
  error: "Couldn't look up this pincode — please enter city and state yourself.",
};

// One-line status under the pincode field (nothing when idle / found)
export function PincodeHint({ status }) {
  const text = HINTS[status];
  if (!text) return null;
  return (
    <small
      style={{
        display: "block",
        marginTop: "0.25rem",
        fontSize: "0.78rem",
        color: status === "loading" ? "var(--text-muted, #64748b)" : "#b45309",
      }}
    >
      {text}
    </small>
  );
}
