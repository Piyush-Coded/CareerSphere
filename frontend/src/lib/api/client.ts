import axios, { AxiosError, type AxiosRequestConfig } from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

declare module "axios" {
  export interface AxiosRequestConfig {
    skipAuthRefresh?: boolean;
  }
}

interface RetryableConfig extends AxiosRequestConfig {
  _retried?: boolean;
}

export const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  // No default Content-Type: axios sets JSON for objects and the correct
  // multipart boundary for FormData bodies automatically.
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = axios
    .post(`${BASE_URL}/auth/refresh`, null, {
      withCredentials: true,
      headers: { "X-Requested-With": "XMLHttpRequest" },
      timeout: 20000,
    })
    .then((response) => {
      const token = response.data?.access_token as string | undefined;
      if (!token) return null;
      accessToken = token;
      return token;
    })
    .catch(() => {
      accessToken = null;
      return null;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export { refreshAccessToken };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = config?.url ?? "";
    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/register");

    if (
      status === 401 &&
      config &&
      !config._retried &&
      !config.skipAuthRefresh &&
      !isAuthEndpoint
    ) {
      config._retried = true;
      const token = await refreshAccessToken();
      if (token) {
        config.headers = config.headers ?? {};
        config.headers.Authorization = `Bearer ${token}`;
        return api.request(config);
      }
      onSessionExpired?.();
    }

    return Promise.reject(error);
  },
);

export function isNetworkError(error: unknown) {
  return axios.isAxiosError(error) && !error.response;
}

export function isAxiosError(error: unknown): error is AxiosError {
  return axios.isAxiosError(error);
}
