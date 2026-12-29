"use client";

import { useEffect, useState } from "react";

// Search box for a list page. Calls onSearch(text) shortly after typing stops, so the API
// isn't hit on every keystroke. value: the search currently applied.
export default function SearchInput({ value, onSearch, placeholder, className }) {
  const [input, setInput] = useState(value);

  useEffect(() => {
    const next = input.trim();
    if (next === value) return;
    const t = setTimeout(() => onSearch(next), 350);
    return () => clearTimeout(t);
  }, [input, value, onSearch]);

  return (
    <input
      type="search"
      className={className}
      style={{ maxWidth: 420 }}
      placeholder={placeholder}
      aria-label={placeholder}
      maxLength={100}
      value={input}
      onChange={(e) => setInput(e.target.value)}
    />
  );
}
