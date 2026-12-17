// Same rules the API (and Shiprocket) enforce — see backend src/common/utils/address.util.js.
export const MIN_ADDRESS_LENGTH = 10;

export const isValidPincode = (v) => /^[1-9]\d{5}$/.test(String(v ?? "").trim());

export const normalizeIndianMobile = (value) => {
  let d = String(value ?? "").replace(/[\s\-().]/g, "");
  if (d.startsWith("+91")) d = d.slice(3);
  else if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
};

// Problems for a pickup/return address (no phone) — empty array means OK
export const addressProblems = ({ address_line1, city, state, pincode }) => {
  const problems = [];
  if (String(address_line1 ?? "").trim().length < MIN_ADDRESS_LENGTH) {
    problems.push(`Address must be at least ${MIN_ADDRESS_LENGTH} characters`);
  } else if (!/\d/.test(String(address_line1 ?? ""))) {
    // Shiprocket rejects pickup addresses without a house/flat/road number
    problems.push("Address must include a house/flat/shop/road number");
  }
  if (!String(city ?? "").trim()) problems.push("City is required");
  if (!String(state ?? "").trim()) problems.push("State is required");
  if (!isValidPincode(pincode)) problems.push("Pincode must be 6 digits");
  return problems;
};

// lookupPincode("122001") → { state: "Haryana", city: "Gurgaon", areas: [...] }
// Uses the free India Post API (no key). Returns null if the pincode isn't found;
// throws if the API is unreachable — callers then just leave the fields manual.
const pincodeCache = new Map();
export const lookupPincode = async (pincode, { signal } = {}) => {
  const pin = String(pincode ?? "").trim();
  if (!isValidPincode(pin)) return null;
  if (pincodeCache.has(pin)) return pincodeCache.get(pin);

  const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal });
  if (!res.ok) throw new Error(`Pincode lookup failed (${res.status})`);
  const [data] = await res.json();
  const offices = data?.Status === "Success" ? data.PostOffice || [] : [];

  // India Post still files Leh/Kargil under Jammu & Kashmir (Ladakh is a UT since 2019)
  const district = offices[0]?.District;
  const result = offices.length
    ? {
        state: /^(leh|kargil)$/i.test(String(district).trim()) ? "Ladakh" : offices[0].State,
        city: district,
        areas: [...new Set(offices.map((o) => o.Name).filter(Boolean))],
      }
    : null;
  pincodeCache.set(pin, result);
  return result;
};

// Spread onto <input> elements for built-in browser validation
export const ADDRESS_INPUT_PROPS = {
  minLength: MIN_ADDRESS_LENGTH,
  pattern: ".*[0-9].*", // must contain a number (house/flat/shop/road no.)
  title: `At least ${MIN_ADDRESS_LENGTH} characters, including a house/shop no., plus street and area`,
};
export const PINCODE_INPUT_PROPS = {
  inputMode: "numeric",
  pattern: "[1-9][0-9]{5}",
  maxLength: 6,
  title: "6-digit pincode",
};
export const MOBILE_INPUT_PROPS = {
  inputMode: "numeric",
  pattern: "[6-9][0-9]{9}",
  maxLength: 10,
  title: "10-digit mobile number",
};
