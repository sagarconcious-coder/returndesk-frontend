// A different pickup address for an RMA, picked on the map (see PickupAddressPicker).
// Form keys are shared by the dealer and the admin "New RMA" forms.
import { addressProblems, normalizeIndianMobile } from "./address";

export const PICKUP_DEFAULTS = {
  pickup_same_as_profile: true,
  pickup_house: "", // shop / house no. + building — typed by the user
  pickup_area: "", // street / area — filled from the map pin, editable
  pickup_landmark: "",
  pickup_latitude: null,
  pickup_longitude: null,
  pickup_address_line1: "", // = house, area — what the API and the courier get
  pickup_city: "",
  pickup_state: "",
  pickup_pincode: "",
  pickup_phone: "",
};

export const joinAddressLine = (house, area) =>
  [house, area]
    .map((s) => String(s ?? "").trim())
    .filter(Boolean)
    .join(", ");

export const hasPickupPin = (form) =>
  Number.isFinite(form.pickup_latitude) && Number.isFinite(form.pickup_longitude);

// Same rules as the API: the address checks, a contact mobile, a landmark and the map pin
export const pickupProblems = (form) => [
  ...(hasPickupPin(form) ? [] : ["Mark the pickup location on the map"]),
  ...(String(form.pickup_house ?? "").trim() ? [] : ["Enter the shop / house no. and building"]),
  ...addressProblems({
    address_line1: form.pickup_address_line1,
    city: form.pickup_city,
    state: form.pickup_state,
    pincode: form.pickup_pincode,
  }),
  ...(String(form.pickup_landmark ?? "").trim().length >= 3 ? [] : ["Enter a landmark (e.g. Opp. SBI Bank)"]),
  ...(normalizeIndianMobile(form.pickup_phone) ? [] : ["Contact mobile must be a valid 10-digit number"]),
];

// The API fields for a custom pickup address
export const pickupPayload = (form) =>
  form.pickup_same_as_profile
    ? { pickup_same_as_profile: true }
    : {
        pickup_same_as_profile: false,
        pickup_address_line1: form.pickup_address_line1.trim(),
        pickup_landmark: form.pickup_landmark.trim(),
        pickup_latitude: form.pickup_latitude,
        pickup_longitude: form.pickup_longitude,
        pickup_city: form.pickup_city.trim(),
        pickup_state: form.pickup_state,
        pickup_pincode: form.pickup_pincode.trim(),
        pickup_phone: normalizeIndianMobile(form.pickup_phone),
      };

// "Shop 12, Mall Road, near SBI Bank, Patiala, Punjab 147001" — for the review step
export const pickupSummary = (form) =>
  [
    form.pickup_address_line1,
    form.pickup_landmark && `near ${form.pickup_landmark}`,
    form.pickup_city,
    `${form.pickup_state} ${form.pickup_pincode}`.trim(),
  ]
    .filter(Boolean)
    .join(", ");

export const mapLink = (lat, lng) => `https://www.google.com/maps?q=${lat},${lng}`;

///////////////////////////////////////////////// Geocoding — Photon (OpenStreetMap data, free, no key)
// Nominatim's usage policy forbids search-as-you-type; Photon is built for it.
const PHOTON = "https://photon.komoot.io";
const INDIA_BBOX = "68,6,98,38";

const areaOf = (p) => {
  const parts = [p.housenumber && p.street ? `${p.housenumber} ${p.street}` : null, p.name, p.street, p.locality, p.district];
  const seen = new Set([String(p.city ?? "").toLowerCase()]);
  return parts
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
    .join(", ");
};

// A Photon feature → what the form needs
const toPlace = (f) => {
  const p = f.properties || {};
  const [lng, lat] = f.geometry?.coordinates || [];
  const pincode = /^[1-9]\d{5}$/.test(String(p.postcode ?? "").trim()) ? String(p.postcode).trim() : "";
  return {
    lat,
    lng,
    area: areaOf(p),
    city: p.city || p.county || p.district || "",
    state: p.state || "",
    pincode,
    label: [p.name, p.street, p.locality || p.district, p.city, p.state].filter(Boolean).join(", "),
  };
};

export const searchPlaces = async (query, { signal, near } = {}) => {
  const params = new URLSearchParams({ q: query, limit: "6", lang: "en", bbox: INDIA_BBOX });
  if (near) {
    params.set("lat", String(near.lat));
    params.set("lon", String(near.lng));
  }
  const res = await fetch(`${PHOTON}/api/?${params}`, { signal });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = await res.json();
  return (data.features || []).filter((f) => f.properties?.countrycode === "IN").map(toPlace);
};

export const reversePlace = async (lat, lng, { signal } = {}) => {
  const res = await fetch(`${PHOTON}/reverse?lat=${lat}&lon=${lng}&lang=en&limit=1`, { signal });
  if (!res.ok) throw new Error(`Lookup failed (${res.status})`);
  const data = await res.json();
  return data.features?.[0] ? toPlace(data.features[0]) : null;
};
