import { NextResponse } from "next/server";

const PUBLIC_PATHS = [
  "/login",
  "/register",
  "/verify-otp",
  "/forgot-password",
  "/admin/login",
];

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

  const isAdminPath =
    pathname.startsWith("/admin") && pathname !== "/admin/login";
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  const isAdminRole = role === "admin" || role === "super_admin";

  if (isAdminPath) {
    if (!token || !isAdminRole) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/admin/login") {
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
