"use client";

import { useEffect, useRef, useState } from "react";
import { isValidPincode, lookupPincode } from "../lib/address";
import { matchState } from "../lib/indiaStates";

const LOOKUP_TIMEOUT_MS = 8000;

// usePincodeAutofill({ getCity, onFill })
// → call onPincodeChange(value) from the pincode input's onChange. Once the value is a
//   valid 6-digit pincode it is looked up and onFill({ state, city? }) is called:
//     - state is always filled (a pincode belongs to exactly one state)
//     - city is filled only if the field is empty or still holds a value we filled
//       earlier — a city the user typed themselves is never overwritten
//   status: idle | loading | found | notfound | error. If the lookup fails the fields
//   simply stay manual. areas = city + post-office names, for a <datalist>.
export default function usePincodeAutofill({ getCity, onFill }) {
  const [lookup, setLookup] = useState({ status: "idle", areas: [] });
  const ctrlRef = useRef(null);
  const lastAutoCity = useRef(null);

  useEffect(() => () => ctrlRef.current?.abort(), []);

  const onPincodeChange = (value) => {
    ctrlRef.current?.abort();
    ctrlRef.current = null;

    const pin = String(value ?? "").trim();
    if (!isValidPincode(pin)) {
      setLookup({ status: "idle", areas: [] });
      return;
    }

    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    const timer = setTimeout(() => ctrl.abort(), LOOKUP_TIMEOUT_MS);
    setLookup({ status: "loading", areas: [] });

    lookupPincode(pin, { signal: ctrl.signal })
      .then((result) => {
        if (ctrlRef.current !== ctrl) return; // a newer pincode was typed meanwhile
        if (!result) {
          setLookup({ status: "notfound", areas: [] });
          return;
        }
        const currentCity = String(getCity?.() ?? "").trim();
        const replaceCity = !currentCity || currentCity === lastAutoCity.current;
        if (replaceCity) lastAutoCity.current = result.city;
        onFill({
          state: matchState(result.state) || result.state,
          ...(replaceCity && { city: result.city }),
        });
        setLookup({ status: "found", areas: [...new Set([result.city, ...result.areas])] });
      })
      .catch(() => {
        if (ctrlRef.current === ctrl) setLookup({ status: "error", areas: [] });
      })
      .finally(() => clearTimeout(timer));
  };

  return { onPincodeChange, ...lookup };
}
