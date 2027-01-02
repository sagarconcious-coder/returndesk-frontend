"use client";

// Pick an RMA's pickup address on an OpenStreetMap map, like Zepto/Blinkit:
// search a place (or use the device's location), drag the pin to the exact shop, then add
// the shop / house no., a landmark and the contact mobile. The pin fills area, city, state
// and pincode; every field stays editable.
//
// Props: form / setForm — the page's form state, with the PICKUP_DEFAULTS keys
//        styles — the page's CSS module (field, formGrid, input, req), so inputs match the page
//        idPrefix — keeps datalist ids unique on the page
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { PINCODE_INPUT_PROPS, MOBILE_INPUT_PROPS } from "../lib/address";
import { matchState } from "../lib/indiaStates";
import { hasPickupPin, joinAddressLine, searchPlaces, reversePlace, mapLink } from "../lib/pickupAddress";
import { StateSelect, CityOptions, PincodeHint } from "./AddressFields";
import usePincodeAutofill from "../hooks/usePincodeAutofill";
import css from "./PickupAddressPicker.module.scss";

const INDIA_CENTER = [22.5, 79];
const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const PIN_ZOOM = 17;

export default function PickupAddressPicker({ form, setForm, styles, idPrefix = "pickup" }) {
  const mapDivRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const leafletRef = useRef(null);
  const reverseCtrl = useRef(null);
  const searchCtrl = useRef(null);
  const onPinMovedRef = useRef(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchStatus, setSearchStatus] = useState("idle"); // idle | loading | empty | error
  const [pinStatus, setPinStatus] = useState("idle"); // idle | locating | looking | error | denied
  const [mapError, setMapError] = useState(false);

  const pinned = hasPickupPin(form);

  const patch = (changes) =>
    setForm((f) => {
      const next = { ...f, ...changes };
      next.pickup_address_line1 = joinAddressLine(next.pickup_house, next.pickup_area);
      return next;
    });
  const set = (key) => (e) => patch({ [key]: e.target.value });

  const pincodeLookup = usePincodeAutofill({
    getCity: () => form.pickup_city,
    onFill: ({ state, city }) => patch({ pickup_state: state, ...(city !== undefined && { pickup_city: city }) }),
  });

  // The place at the pin → area / city / state / pincode (the user can still edit them)
  const fillFromPlace = (place) =>
    patch({
      ...(place.area && { pickup_area: place.area }),
      ...(place.city && { pickup_city: place.city }),
      ...(place.state && { pickup_state: matchState(place.state) || place.state }),
      ...(place.pincode && { pickup_pincode: place.pincode }),
    });

  // Pin moved (dragged, map tapped, current location) → save it and look up what's there
  const onPinMoved = async (lat, lng) => {
    patch({ pickup_latitude: round6(lat), pickup_longitude: round6(lng) });
    reverseCtrl.current?.abort();
    const ctrl = new AbortController();
    reverseCtrl.current = ctrl;
    setPinStatus("looking");
    try {
      const place = await reversePlace(lat, lng, { signal: ctrl.signal });
      if (reverseCtrl.current !== ctrl) return;
      if (place) fillFromPlace(place);
      setPinStatus("idle");
    } catch {
      if (reverseCtrl.current === ctrl) setPinStatus("error");
    }
  };
  // Leaflet handlers are bound once; they call the latest onPinMoved through this ref
  useEffect(() => {
    onPinMovedRef.current = onPinMoved;
  });

  const placePin = (lat, lng, zoom) => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    if (!markerRef.current) {
      markerRef.current = L.marker([lat, lng], { draggable: true, icon: pinIcon(L), autoPan: true }).addTo(map);
      markerRef.current.on("dragend", (e) => {
        const p = e.target.getLatLng();
        onPinMovedRef.current(p.lat, p.lng);
      });
    } else {
      markerRef.current.setLatLng([lat, lng]);
    }
    if (zoom) map.flyTo([lat, lng], zoom, { duration: 0.6 });
  };

  ///////////////////////////////////////// Map — Leaflet only runs in the browser, so load it here
  useEffect(() => {
    let cancelled = false;
    import("leaflet")
      .then((mod) => {
        if (cancelled || !mapDivRef.current || mapRef.current) return;
        const L = mod.default || mod;
        leafletRef.current = L;
        const start = pinned ? [form.pickup_latitude, form.pickup_longitude] : INDIA_CENTER;
        const map = L.map(mapDivRef.current, { zoomControl: true, attributionControl: true }).setView(
          start,
          pinned ? PIN_ZOOM : 5,
        );
        L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: OSM_ATTRIBUTION }).addTo(map);
        map.on("click", (e) => {
          placePin(e.latlng.lat, e.latlng.lng);
          onPinMovedRef.current(e.latlng.lat, e.latlng.lng);
        });
        mapRef.current = map;
        if (pinned) placePin(form.pickup_latitude, form.pickup_longitude);
      })
      .catch(() => !cancelled && setMapError(true));
    return () => {
      cancelled = true;
      reverseCtrl.current?.abort();
      searchCtrl.current?.abort();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // the map is created once; later pin moves go through placePin
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  ///////////////////////////////////////// Search as you type (debounced)
  const searchTimer = useRef(null);
  useEffect(() => () => clearTimeout(searchTimer.current), []);
  const onQueryChange = (value) => {
    setQuery(value);
    clearTimeout(searchTimer.current);
    searchCtrl.current?.abort();
    const q = value.trim();
    if (q.length < 3) {
      setResults([]);
      setSearchStatus("idle");
      return;
    }
    const ctrl = new AbortController();
    searchCtrl.current = ctrl;
    searchTimer.current = setTimeout(async () => {
      setSearchStatus("loading");
      try {
        const map = mapRef.current;
        const center = map?.getCenter();
        const near = map && map.getZoom() >= 10 ? { lat: center.lat, lng: center.lng } : null;
        const found = await searchPlaces(q, { signal: ctrl.signal, near });
        if (searchCtrl.current !== ctrl) return;
        setResults(found);
        setSearchStatus(found.length ? "idle" : "empty");
      } catch {
        if (searchCtrl.current === ctrl) setSearchStatus(ctrl.signal.aborted ? "idle" : "error");
      }
    }, 400);
  };

  const chooseResult = (place) => {
    searchCtrl.current?.abort();
    setResults([]);
    setQuery(place.label);
    placePin(place.lat, place.lng, PIN_ZOOM);
    patch({ pickup_latitude: round6(place.lat), pickup_longitude: round6(place.lng) });
    fillFromPlace(place);
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setPinStatus("denied");
      return;
    }
    setPinStatus("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        placePin(coords.latitude, coords.longitude, PIN_ZOOM);
        onPinMovedRef.current(coords.latitude, coords.longitude);
      },
      (err) => setPinStatus(err.code === err.PERMISSION_DENIED ? "denied" : "error"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  return (
    <div className={css.picker}>
      {/* 1. Find the place */}
      <div className={css.searchRow}>
        <div className={css.searchBox}>
          <input
            className={styles.input}
            placeholder="Search shop, street or area (e.g. Sunlight Electronics, Patiala)"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            autoComplete="off"
          />
          {results.length > 0 && (
            <ul className={css.results}>
              {results.map((r, i) => (
                <li key={`${r.lat},${r.lng},${i}`}>
                  <button type="button" onClick={() => chooseResult(r)}>
                    {r.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="button" className={css.locateBtn} onClick={useCurrentLocation}>
          ◎ Use current location
        </button>
      </div>
      {searchStatus === "loading" && <small className={css.hint}>Searching…</small>}
      {searchStatus === "empty" && <small className={css.hint}>No places found — try a nearby street or area, then drag the pin.</small>}
      {searchStatus === "error" && <small className={css.warn}>Search isn&apos;t responding — tap the map to drop the pin instead.</small>}

      {/* 2. Put the pin exactly on the shop */}
      <div className={css.mapWrap}>
        <div ref={mapDivRef} className={css.map} />
        {!pinned && !mapError && <div className={css.mapTip}>Search, use your location, or tap the map to drop the pin</div>}
        {mapError && <div className={css.mapTip}>The map couldn&apos;t load — please refresh the page.</div>}
      </div>
      <small className={pinStatus === "error" || pinStatus === "denied" ? css.warn : css.hint}>
        {pinStatus === "locating" && "Finding your location…"}
        {pinStatus === "looking" && "Reading the address at the pin…"}
        {pinStatus === "denied" && "Location access is off — allow it in the browser, or search / tap the map."}
        {pinStatus === "error" && "Couldn't read the address at the pin — please fill it in below."}
        {pinStatus === "idle" &&
          (pinned ? (
            <>
              Drag the pin onto the exact shop.{" "}
              <a href={mapLink(form.pickup_latitude, form.pickup_longitude)} target="_blank" rel="noreferrer">
                Check in Google Maps
              </a>
            </>
          ) : (
            "The courier uses this pin to find the shop."
          ))}
      </small>

      {/* 3. Complete the address */}
      <div className={styles.formGrid} style={{ marginTop: "0.75rem" }}>
        <div className={styles.field}>
          <label>
            Shop / House No. &amp; Building <span className={styles.req}>*</span>
          </label>
          <input
            className={styles.input}
            placeholder="e.g. Shop No. B-17/472, Sunlight Electronics"
            value={form.pickup_house}
            maxLength={120}
            onChange={set("pickup_house")}
          />
        </div>
        <div className={styles.field}>
          <label>Street / Area</label>
          <input
            className={styles.input}
            placeholder="Filled from the map — edit if needed"
            value={form.pickup_area}
            maxLength={130}
            onChange={set("pickup_area")}
          />
        </div>
        <div className={styles.field}>
          <label>
            Landmark <span className={styles.req}>*</span>
          </label>
          <input
            className={styles.input}
            placeholder="e.g. Opp. SBI Bank, near Bus Stand"
            value={form.pickup_landmark}
            maxLength={120}
            onChange={set("pickup_landmark")}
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
            list={`${idPrefix}-city-options`}
            value={form.pickup_city}
            onChange={set("pickup_city")}
          />
          <CityOptions id={`${idPrefix}-city-options`} areas={pincodeLookup.areas} />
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
    </div>
  );
}

const round6 = (n) => Math.round(n * 1e6) / 1e6;

// A CSS pin (no marker image files — those break under bundlers)
const pinIcon = (L) =>
  L.divIcon({
    className: css.pinIcon,
    html: `<span class="${css.pin}"></span>`,
    iconSize: [30, 32],
    iconAnchor: [15, 30],
  });
