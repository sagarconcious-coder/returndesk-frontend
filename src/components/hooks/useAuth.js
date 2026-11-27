export const DEALER_TOKEN_KEY = "rd_dealer_token";
export const ADMIN_TOKEN_KEY = "rd_admin_token";
const LEGACY_TOKEN_KEY = "rd_auth_token"; // old shared cookie — cleared on logout
const MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

// Dealer and admin each get their own cookie so both can be signed in at once.
// The side is decided by the current page: /admin/* uses the admin token.
const onAdminSide = () => typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
const tokenKey = () => (onAdminSide() ? ADMIN_TOKEN_KEY : DEALER_TOKEN_KEY);

// remember = false → session cookie (cleared when the browser closes);
// remember = true  → persists for the token's 7-day lifetime.
export const saveToken = (token, { remember = true } = {}) => {
  const maxAge = remember ? `; max-age=${MAX_AGE}` : "";
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${tokenKey()}=${token}; path=/${maxAge}; SameSite=Lax${secure}`;
};

export const getToken = () => {
  if (typeof window === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${tokenKey()}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
};

export const removeToken = () => {
  document.cookie = `${tokenKey()}=; path=/; max-age=0; SameSite=Lax`;
  document.cookie = `${LEGACY_TOKEN_KEY}=; path=/; max-age=0; SameSite=Lax`;
};

export const isLoggedIn = () => {
  const token = getToken();
  if (!token) return false;

  try {
    const payload = JSON.parse(atob(token.split(".")[1])); // atob => base64 decode
    if (!payload.exp) return false;
    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
};

export const getAdminRole = () => {
  const token = getToken();
  if (!token) return null;
  try {
    return JSON.parse(atob(token.split(".")[1])).role || null;
  } catch {
    return null;
  }
};
