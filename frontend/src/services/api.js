import axios from "axios";
import { API_DEFAULT_BASE_URL } from "../constants/app";

const env = import.meta.env;

const API_BASE_URL = env.VITE_API_BASE_URL || API_DEFAULT_BASE_URL;
const API_TIMEOUT_MS = Number(env.VITE_API_TIMEOUT_MS || 10000);

const AUTH_ENDPOINTS = ["/auth/login", "/auth/refresh"];
const REFRESHABLE_CODES = new Set(["TOKEN_EXPIRED", "TOKEN_MISSING"]);
const SESSION_ENDING_CODES = new Set(["TOKEN_INVALID", "TOKEN_REUSED"]);

// The access token lives only in memory so XSS cannot read it from storage.
// The refresh token is an HttpOnly cookie restored through bootstrapSession().
let accessToken = null;
let onSessionExpired = () => {};
let refreshPromise = null;
let bootstrapPromise = null;

export function setAccessToken(token) {
  accessToken = token ?? null;
}

export function clearAccessToken() {
  accessToken = null;
  bootstrapPromise = null;
}

export function onAuthFailure(handler) {
  onSessionExpired = typeof handler === "function" ? handler : () => {};
}

function endSession() {
  clearAccessToken();
  onSessionExpired();
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// Refresh tokens rotate on every use and the backend revokes the whole session
// when a rotated token is replayed, so concurrent 401s must share one refresh.
function refreshSession() {
  refreshPromise ??= apiClient
    .post("/auth/refresh")
    .then((response) => {
      const payload = response.data?.data ?? null;
      setAccessToken(payload?.accessToken);
      return payload;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

function isAuthEndpoint(config) {
  return AUTH_ENDPOINTS.some((path) => config?.url?.includes(path));
}

async function retryWithFreshToken(original) {
  original._retried = true;
  const payload = await refreshSession().catch(() => null);
  if (!payload?.accessToken) return null;
  original.headers = { ...original.headers, Authorization: `Bearer ${payload.accessToken}` };
  return apiClient.request(original);
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const code = error.response?.data?.code;

    if (status === 403 && code === "ACCOUNT_SUSPENDED") endSession();

    if (status === 401 && original && !isAuthEndpoint(original)) {
      if (SESSION_ENDING_CODES.has(code)) endSession();

      if (REFRESHABLE_CODES.has(code) && !original._retried) {
        const retried = await retryWithFreshToken(original);
        if (retried) return retried;
        endSession();
      }
    }

    return Promise.reject(normalizeError(error));
  },
);

export function normalizeError(error) {
  if (!error?.response && error?.code && error?.status && error?.message) return error;
  if (error?.response?.data?.code) return error.response.data;

  if (error?.response?.data) {
    return {
      status: error.response.status,
      code: "INTERNAL",
      message: error.response.data.message || "Terjadi kesalahan pada server.",
    };
  }

  if (error?.code === "ECONNABORTED") {
    return { status: 408, code: "TIMEOUT", message: "Permintaan terlalu lama. Coba lagi." };
  }

  return {
    status: 0,
    code: "NETWORK_ERROR",
    message: "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
  };
}

/** Sends a request and unwraps the `{ success, message, data }` envelope. */
export async function request({ method = "get", url = "/", data, params, headers = {}, timeout }) {
  const config = { method, url, headers };
  if (timeout !== undefined) config.timeout = timeout;
  // A `null` body would be sent as the JSON literal `null`, which express.json() rejects.
  if (data != null) config.data = data;
  if (params != null) config.params = params;

  const response = await apiClient.request(config);
  return response.data?.data ?? null;
}

/** Restores the session from the refresh cookie once per page load. */
export function bootstrapSession() {
  bootstrapPromise ??= refreshSession()
    .then((payload) => payload?.user ?? null)
    .catch(() => {
      accessToken = null;
      return null;
    });
  return bootstrapPromise;
}

export { apiClient };
