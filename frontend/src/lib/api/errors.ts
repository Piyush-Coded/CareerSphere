import { isAxiosError, isNetworkError } from "./client";

export interface NormalizedError {
  status: number | null;
  message: string;
  fieldErrors: Record<string, string>;
  isNetwork: boolean;
}

type ApiErrorBody = {
  detail?: unknown;
  message?: unknown;
};

function extractDetail(detail: unknown): {
  message: string | null;
  fieldErrors: Record<string, string>;
} {
  const fieldErrors: Record<string, string> = {};

  if (typeof detail === "string") {
    return { message: detail, fieldErrors };
  }

  if (Array.isArray(detail)) {
    const messages: string[] = [];
    for (const item of detail) {
      if (!item || typeof item !== "object") continue;
      const entry = item as { loc?: unknown[]; msg?: unknown };
      const msg = typeof entry.msg === "string" ? entry.msg : null;
      const field = Array.isArray(entry.loc)
        ? entry.loc.filter((part) => part !== "body" && part !== "query").join(".")
        : null;
      if (field && msg) fieldErrors[field] = msg;
      if (msg) messages.push(field ? `${field}: ${msg}` : msg);
    }
    return { message: messages[0] ?? "Please check the highlighted fields.", fieldErrors };
  }

  if (detail && typeof detail === "object" && "message" in detail) {
    const message = (detail as { message?: unknown }).message;
    if (typeof message === "string") return { message, fieldErrors };
  }

  return { message: null, fieldErrors };
}

export function normalizeError(error: unknown): NormalizedError {
  if (isNetworkError(error)) {
    return {
      status: null,
      message: "Cannot reach the CareerSphere API. Check your connection and try again.",
      fieldErrors: {},
      isNetwork: true,
    };
  }

  if (isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const body = (error.response?.data ?? {}) as ApiErrorBody;
    const detail = extractDetail(body.detail);
    let message = detail.message;

    if (!message && typeof body.message === "string") message = body.message;
    if (!message) message = defaultMessageForStatus(status);

    return { status, message, fieldErrors: detail.fieldErrors, isNetwork: false };
  }

  if (error instanceof Error && error.message) {
    return { status: null, message: error.message, fieldErrors: {}, isNetwork: false };
  }

  return {
    status: null,
    message: "Something went wrong. Please try again.",
    fieldErrors: {},
    isNetwork: false,
  };
}

export function defaultMessageForStatus(status: number | null): string {
  switch (status) {
    case 400:
      return "The request could not be processed.";
    case 401:
      return "Invalid or expired authentication credentials.";
    case 403:
      return "You do not have permission to perform this action.";
    case 404:
      return "The requested resource was not found.";
    case 409:
      return "This action conflicts with existing data.";
    case 422:
      return "Please check the highlighted fields.";
    case 429:
      return "Too many requests. Please wait a moment and try again.";
    case 500:
      return "The server encountered an error. Please try again later.";
    default:
      return "Something went wrong. Please try again.";
  }
}
