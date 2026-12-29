import { removeToken, getToken } from "../hooks/useAuth";
import { disconnectSocket } from "./socket";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

///////////////// Common request method
const request = async (endpoint, options = {}) => {
  const { headers, redirectOn401 = true, ...rest } = options;
  // FormData (file uploads) must not get a JSON Content-Type — the browser sets the multipart one itself
  const isForm = typeof FormData !== "undefined" && rest.body instanceof FormData;
  let res;
  try {
    res = await fetch(`${BASE_URL}${endpoint}`, {
      headers: { ...(isForm ? {} : { "Content-Type": "application/json" }), ...headers },
      ...rest,
    });
  } catch {
    throw new Error("Can't reach the server — check your connection and try again.");
  }
  // A proxy error page (502/504) or other non-JSON body must not surface as "Unexpected token <"
  let data;
  try {
    data = await res.json();
  } catch {
    data = {
      message: res.ok
        ? "The server sent an unexpected response."
        : `The server is having trouble (error ${res.status}). Please try again shortly.`,
    };
    if (res.ok) throw new Error(data.message);
  }
  if (!res.ok) {
    if (redirectOn401 && res.status === 401 && typeof window !== "undefined") {
      const onAdminSide = window.location.pathname.startsWith("/admin");
      removeToken();
      disconnectSocket();
      window.location.href = onAdminSide ? "/admin/login" : "/login";
    }
    const error = new Error(data.message || "Something Went Wrong");
    if (data.retryAfter !== undefined) error.retryAfter = data.retryAfter;
    if (data.details) error.details = data.details; // e.g. per-row bulk import errors
    throw error;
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
    // A 401 here means the registration session expired — show that message on the
    // form instead of treating it as a logged-in session and bouncing to /login.
    redirectOn401: false,
  });

export const loginDealer = (email, password) =>
  request("/dealers/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    redirectOn401: false,
  });

export const loginAdmin = (email, password) =>
  request("/admin/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    redirectOn401: false,
  });

export const forgotPassword = (email) =>
  request("/dealers/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const resetPassword = (email, otp, new_password) =>
  request("/dealers/reset-password", {
    method: "POST",
    body: JSON.stringify({ email, otp, new_password }),
  });

export const forgotAdminPassword = (email) =>
  request("/admin/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const resetAdminPassword = (email, otp, new_password) =>
  request("/admin/reset-password", {
    method: "POST",
    body: JSON.stringify({ email, otp, new_password }),
  });

// ── Helpers ─────────────────────────────────────────────────────
const authRequest = (endpoint, options = {}) => {
  const token = getToken(); // dealer or admin token, depending on the current page
  return request(endpoint, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...options.headers },
  });
};

// ── Dashboard ───────────────────────────────────────────────────
export const getDashboardStats = () => authRequest("/dealers/dashboard/stats");
export const getRecentRmas = () => authRequest("/dealers/dashboard/recent-rmas");

// ── RMAs ────────────────────────────────────────────────────────
export const getMyRmas = (params = "") => authRequest(`/rmas/my-rmas${params}`);
export const getRmaById = (id) => authRequest(`/rmas/${id}`);
export const createRma = (data) => authRequest("/rmas/create", { method: "POST", body: JSON.stringify(data) });
// Add more files to an existing RMA — attachments: [{ file_name, key, kind }] (keys from uploadFile)
export const addRmaAttachments = (id, attachments) =>
  authRequest(`/rmas/${encodeURIComponent(id)}/attachments`, {
    method: "POST",
    body: JSON.stringify({ attachments }),
  });
///////////////////// Upload one file to the API (stored on the file server) → { data: { key } }
// The key is sent back later with createRma / addRmaAttachments.
export const uploadFile = (file) => {
  const body = new FormData();
  body.append("file", file, file.name);
  return authRequest("/uploads", { method: "POST", body });
};

////////////////////////////////// Verify Product from the DB

export const verifyProduct = async (serialNum) => authRequest(`/products/verify/${encodeURIComponent(serialNum)}`);

// ── Shipments ───────────────────────────────────────────────────
export const getMyShipments = () => authRequest("/dealers/shipments");
export const trackShipment = (trackingNumber) =>
  authRequest(`/dealers/shipments/track/${encodeURIComponent(trackingNumber)}`);

// ── Notifications ───────────────────────────────────────────────
export const getNotifications = () => authRequest("/dealers/notifications");
export const markNotificationsRead = () => authRequest("/dealers/notifications/mark-read", { method: "POST" });
export const markNotificationRead = (id) => authRequest(`/notifications/${id}/read`, { method: "PUT" });

// ── Admin Notifications ────────────────────────────────────────
export const getAdminNotifications = () => authRequest("/admin/notifications");
export const markAdminNotificationsRead = () => authRequest("/admin/notifications/read-all", { method: "PUT" });
export const markAdminNotificationRead = (id) => authRequest(`/admin/notifications/${id}/read`, { method: "PUT" });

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

// Dealer withdraws their own RMA (pending, or approved before a pickup is arranged)
export const cancelRma = (id, reason) =>
  authRequest(`/rmas/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason: reason || undefined }),
  });

// ── Admin: Account ────────────────────────────────────────────────
export const getAdminProfile = () => authRequest("/admin/profile");
export const updateAdminProfile = (data) =>
  authRequest("/admin/profile", {
    method: "PUT",
    body: JSON.stringify(data),
  });

export const changeAdminPassword = (data) =>
  authRequest("/admin/profile/change-password", {
    method: "POST",
    body: JSON.stringify(data),
  });

// ── Admin: Dashboard ──────────────────────────────────────────────
export const getAdminDashboardStats = () => authRequest("/admin/dashboard/stats");

// ── Admin: Admins ─────────────────────────────────────────────────
export const getAdminAdmins = () => authRequest("/admin/admins");

export const createAdminAdmin = (data) => authRequest("/admin/admins", { method: "POST", body: JSON.stringify(data) });
export const deactivateAdminAdmin = (id) => authRequest(`/admin/admins/${id}/deactivate`, { method: "PUT" });

export const reactivateAdminAdmin = (id) => authRequest(`/admin/admins/${id}/reactivate`, { method: "PUT" });

export const updateAdminAdminRole = (id, role) =>
  authRequest(`/admin/admins/${id}/role`, {
    method: "PUT",
    body: JSON.stringify({ role }),
  });

// ── Admin: Dealers ──────────────────────────────────────────────
export const getAdminDealers = (status = "") => authRequest(`/admin/dealers${status ? `?status=${status}` : ""}`);
export const getAdminDealerById = (id) => authRequest(`/admin/dealers/${id}`);
export const approveAdminDealer = (id) => authRequest(`/admin/dealers/${id}/approve`, { method: "PUT" });
export const rejectAdminDealer = (id, reason) =>
  authRequest(`/admin/dealers/${id}/reject`, {
    method: "PUT",
    body: JSON.stringify({ reason }),
  });

// ── Admin: RMAs ──────────────────────────────────────────────────
export const getAdminRmas = (status = "", dealer_id, { limit, search } = {}) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (dealer_id) params.set("dealer_id", dealer_id);
  if (limit) params.set("limit", String(limit));
  if (search) params.set("search", search);
  const query = params.toString();
  return authRequest(`/admin/rmas${query ? `?${query}` : ""}`);
};

export const getAdminRmaById = (id) => authRequest(`/admin/rmas/${id}`);
// Admin raises an RMA on a dealer's behalf — the API approves it straight away
export const createAdminRma = (data) => authRequest("/admin/rmas", { method: "POST", body: JSON.stringify(data) });
export const approveAdminRma = (id) => authRequest(`/admin/rmas/${id}/approve`, { method: "PUT" });
export const rejectAdminRma = (id, reason) =>
  authRequest(`/admin/rmas/${id}/reject`, {
    method: "PUT",
    body: JSON.stringify({ reason }),
  });

// Approved RMAs with no active pickup, grouped by dealer: [{ dealer, rmas: [...] }]
export const getPickupQueue = () => authRequest("/admin/shipments/awaiting-pickup");

export const requestPickup = (rma_ids) =>
  authRequest("/admin/shipments/pickup-request", {
    method: "POST",
    body: JSON.stringify({ rma_ids }),
  });

// replacement_serial: also send this new unit to the dealer with the pickup
export const requestPickupForRma = (id, replacement_serial) =>
  requestPickup([replacement_serial ? { rma_id: id, replacement_serial } : id]);

export const retryPickupForShipment = (shipmentId) =>
  authRequest(`/admin/shipments/${shipmentId}/retry-pickup`, {
    method: "POST",
  });

export const retryOutboundShipment = (shipmentId) =>
  authRequest(`/admin/shipments/${shipmentId}/retry-outbound`, {
    method: "POST",
  });

export const cancelPickupForShipment = (shipmentId) =>
  authRequest(`/admin/shipments/${shipmentId}/cancel-pickup`, {
    method: "POST",
  });

// ── Admin: Products ───────────────────────────────────────────────
export const getAdminProducts = ({ search = "", page = 1, limit = 50 } = {}) => {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  params.set("page", page);
  params.set("limit", limit);
  return authRequest(`/admin/products?${params.toString()}`);
};

export const registerAdminProduct = (data) =>
  authRequest("/admin/products", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const registerAdminProductsBulk = (products) =>
  authRequest("/admin/products/bulk", {
    method: "POST",
    body: JSON.stringify({ products }),
  });

export const updateAdminProduct = (id, data) =>
  authRequest(`/admin/products/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

export const deleteAdminProduct = (id) => authRequest(`/admin/products/${id}`, { method: "DELETE" });

// ── Admin: Repairs ────────────────────────────────────────────────
export const getAdminRepairs = (status = "") => authRequest(`/admin/repairs${status ? `?status=${status}` : ""}`);

export const startAdminRepair = (rma_id, technician_name) =>
  authRequest(`/admin/repairs/${rma_id}/start`, {
    method: "POST",
    body: JSON.stringify({ technician_name }),
  });

export const updateAdminRepair = (rma_id, fields) =>
  authRequest(`/admin/repairs/${rma_id}`, {
    method: "PUT",
    body: JSON.stringify(fields),
  });

export const completeAdminRepair = (rma_id, repair_notes) =>
  authRequest(`/admin/repairs/${rma_id}/complete`, {
    method: "PUT",
    body: JSON.stringify({ repair_notes }),
  });

export const markAdminRepairUnrepairable = (rma_id, repair_notes) =>
  authRequest(`/admin/repairs/${rma_id}/unrepairable`, {
    method: "PUT",
    body: JSON.stringify({ repair_notes }),
  });

// ── Admin: Shipments ─────────────────────────────────────────────
export const createAdminShipment = (rma_id, direction, returnAddress = {}) =>
  authRequest(`/admin/shipments/${rma_id}`, {
    method: "POST",
    body: JSON.stringify({ direction, ...returnAddress }),
  });

// A replacement charger already sent outside the system — recorded as a delivered parcel
// details: { replacement_serial, courier_name?, tracking_number?, already_delivered? }
export const recordManualReplacement = (rma_id, details) =>
  authRequest(`/admin/shipments/${rma_id}/manual-replacement`, {
    method: "POST",
    body: JSON.stringify(details),
  });

export const getAdminShipments = (status = "", direction = "") => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (direction) params.set("direction", direction);
  const query = params.toString();
  return authRequest(`/admin/shipments${query ? `?${query}` : ""}`);
};

export const updateAdminShipment = (id, data) =>
  authRequest(`/admin/shipments/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
