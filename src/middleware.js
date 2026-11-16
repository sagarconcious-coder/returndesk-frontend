import { NextResponse } from "next/server";

const PUBLIC_PATHS = [
  "/login",
  "/register",
  "/verify-otp",
  "/forgot-password",
  "/admin/login",
  "/admin/forgot-password",
];

// Admin pages reachable without an admin session
const ADMIN_PUBLIC_PATHS = ["/admin/login", "/admin/forgot-password"];

// Reads the `role` claim without verifying the signature — routing convenience
// only. The backend independently verifies + enforces the real JWT on every
// request via `authenticate`/`requireAdmin`, so this can't be used to forge access.
function getRole(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.role || null;
  } catch {
    return null;
  }
}

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("rd_auth_token")?.value;
  const role = token ? getRole(token) : null;

  const isAdminPublic = ADMIN_PUBLIC_PATHS.includes(pathname);
  const isAdminPath = pathname.startsWith("/admin") && !isAdminPublic;
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  const isAdminRole = role === "admin" || role === "super_admin";

  if (isAdminPath) {
    if (!token || !isAdminRole) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  if (isAdminPublic) {
    if (token && isAdminRole) {
      return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    }
    return NextResponse.next();
  }

  if (!isPublic && !token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!isPublic && token && role !== "dealer") {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  if (isPublic && token && role === "dealer") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|favicon.ico|logo.png|api).*)"],
};
