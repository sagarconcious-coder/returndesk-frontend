const TOKEN_KEY = "rd_auth_token";
const MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

// remember = false → session cookie (cleared when the browser closes);
// remember = true  → persists for the token's 7-day lifetime.
export const saveToken = (token, { remember = true } = {}) => {
  const maxAge = remember ? `; max-age=${MAX_AGE}` : "";
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${TOKEN_KEY}=${token}; path=/${maxAge}; SameSite=Lax${secure}`;
};

export const getToken = () => {
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${TOKEN_KEY}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
};

export const removeToken = () => {
  document.cookie = `${TOKEN_KEY}=; path=/; max-age=0; SameSite=Lax`;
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
