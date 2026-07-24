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
  } else {
    socket.auth = { token };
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