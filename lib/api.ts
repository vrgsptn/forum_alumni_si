import type { PaginationMeta } from "@/types/forum";

export const SESSION_EXPIRED_EVENT = "forum-alumni-session-expired";

const SESSION_EVENT_SKIP_PATHS = [
  "/api/auth/login",
  "/api/auth/admin-login",
  "/api/auth/register",
  "/api/auth/verify-email",
  "/api/auth/reset-password",
  "/api/auth/me",
];

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  message?: string;
  meta?: PaginationMeta;
}

export interface ApiErrorEnvelope {
  success: false;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export class ApiError extends Error {
  readonly code: string;
  readonly details?: unknown;
  readonly status: number;

  constructor(
    code: string,
    message: string,
    details?: unknown,
    status = 500,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

function resolveApiUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  if (path.startsWith("/api/") || path === "/api") {
    return path;
  }
  if (path.startsWith("/")) {
    return `/api${path}`;
  }
  return `/api/${path}`;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  try {
    const text = await response.text();
    return text ? { message: text } : null;
  } catch {
    return null;
  }
}

/**
 * Performs a typed API request against the proxied backend, returning the full
 * `{ success, data, message, meta }` envelope when present.
 */
export async function apiFetchEnvelope<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiSuccessEnvelope<T>> {
  const { headers: customHeaders, body, ...restOptions } = options;
  const headers = new Headers(customHeaders);

  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;
  if (!isFormData && body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  const response = await fetch(resolveApiUrl(path), {
    ...restOptions,
    body,
    headers,
    credentials: "include",
  });

  const payload = await parseResponseBody(response);

  if (
    !response.ok ||
    (payload &&
      typeof payload === "object" &&
      "success" in payload &&
      (payload as { success: unknown }).success === false)
  ) {
    const errorPayload = (payload ?? {}) as ApiErrorEnvelope & {
      message?: string;
    };
    const code =
      errorPayload.error?.code ||
      (response.status === 401
        ? "UNAUTHORIZED"
        : response.status === 403
          ? "FORBIDDEN"
          : response.status === 404
            ? "NOT_FOUND"
            : "REQUEST_FAILED");
    const message =
      errorPayload.error?.message ||
      errorPayload.message ||
      response.statusText ||
      "Terjadi kesalahan saat memproses permintaan.";

    const resolvedPath = resolveApiUrl(path);
    if (
      response.status === 401 &&
      typeof window !== "undefined" &&
      !SESSION_EVENT_SKIP_PATHS.some((skip) => resolvedPath.startsWith(skip))
    ) {
      window.dispatchEvent(
        new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { code } }),
      );
    }

    throw new ApiError(
      code,
      message,
      errorPayload.error?.details,
      response.status,
    );
  }

  if (
    payload &&
    typeof payload === "object" &&
    "success" in payload &&
    (payload as { success: unknown }).success === true
  ) {
    return payload as ApiSuccessEnvelope<T>;
  }

  return {
    success: true,
    data: payload as T,
  };
}

/**
 * Performs a typed API request against `/api/*` using `credentials: 'include'`
 * and unwraps the `{ success, data, error }` envelope.
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const envelope = await apiFetchEnvelope<T>(path, options);
  return envelope.data;
}
