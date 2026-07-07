import { removeToken } from "../hooks/useAuth";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";

///////////////// Common request method
const request = async (endpoint, options = {}) => {
  const { headers, ...rest } = options;
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: { "Content-Type": "application/json", ...headers },
    ...rest,
  });
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      removeToken();
      window.location.href = "/login";
    }
    throw new Error(data.message || "Something Went Wrong");
  }
  return data;
};

// ── Auth ────────────────────────────────────────────────────────
export const requestOtp = (email) =>
  request("/dealers/request-otp", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const verifyOtp = (email, otp) =>
  request("/dealers/verify-otp", {
    method: "POST",
    body: JSON.stringify({ email, otp }),
  });

export const registerDealer = (token, data) =>
  request("/dealers/register", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  });

export const loginDealer = (email, password) =>
  request("/dealers/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

// ── Helpers ─────────────────────────────────────────────────────
const getTokenFromCookie = () => {
  if (typeof window === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
};

const authRequest = (endpoint, options = {}) => {
  const token = getTokenFromCookie();
  return request(endpoint, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...options.headers },
  });
};

// ── Dashboard ───────────────────────────────────────────────────
export const getDashboardStats = () => authRequest("/dealers/dashboard/stats");
export const getRecentRmas = () =>
  authRequest("/dealers/dashboard/recent-rmas");

// ── RMAs ────────────────────────────────────────────────────────
export const getMyRmas = (params = "") => authRequest(`/rmas/my-rmas${params}`);
export const getRmaById = (id) => authRequest(`/rmas/${id}`);
export const createRma = (data) =>
  authRequest("/rmas/create", { method: "POST", body: JSON.stringify(data) });

///////////////////// Frontend req to backend for presigned url to upload file
export const presignUpload = (file_name, content_type, file_size) =>
  authRequest("/uploads/presign", {
    method: "POST",
    body: JSON.stringify({ file_name, content_type, file_size }),
  });
////////////////////// Function to upload file to Amazon S3
export const uploadFileToS3 = async (uploadUrl, file) => {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) {
    throw new Error(`Upload to S3 failed with status ${res.status}`);
  }
};
// ── Shipments ───────────────────────────────────────────────────
export const getMyShipments = () => authRequest("/dealers/shipments");
export const getShipmentById = (id) => authRequest(`/dealers/shipments/${id}`);
export const trackShipment = (trackingNumber) =>
  authRequest(`/dealers/shipments/track/${trackingNumber}`);

// ── Invoices ────────────────────────────────────────────────────
export const getMyInvoices = () => authRequest("/dealers/invoices");
export const getInvoiceById = (id) => authRequest(`/dealers/invoices/${id}`);

// ── Notifications ───────────────────────────────────────────────
export const getNotifications = () => authRequest("/dealers/notifications");
export const markNotificationsRead = () =>
  authRequest("/dealers/notifications/mark-read", { method: "POST" });

// ── Profile ─────────────────────────────────────────────────────
export const getProfile = () => authRequest("/dealers/profile");
export const updateProfile = (data) =>
  authRequest("/dealers/profile", {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const changePassword = (data) =>
  authRequest("/dealers/profile/change-password", {
    method: "POST",
    body: JSON.stringify(data),
  });
