import { io } from "socket.io-client";
import { getToken } from "../hooks/useAuth";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
const SOCKET_URL = BASE_URL.replace(/\/api\/?$/, "");

let socket = null;

export const getSocket = () => {
  if (typeof window === "undefined") return null;

  const token = getToken();
  if (!token) return null;

  if (!socket) {
    socket = io(SOCKET_URL, {
      auth: { token },
      autoConnect: false,
    });
    // The server refuses the handshake for an expired token or a deactivated / rejected
    // account — retrying can't fix that, so stop instead of reconnecting forever.
    socket.on("connect_error", (err) => {
      if (/token|no longer active|authentication/i.test(err?.message || "")) socket?.disconnect();
    });
  } else if (socket.auth?.token !== token) {
    // Logged in again (new token) while the old connection was open: reconnect with it,
    // so the server puts this socket in the right dealer/admin room.
    socket.auth = { token };
    if (socket.connected) socket.disconnect();
  }

  if (!socket.connected) socket.connect();
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};