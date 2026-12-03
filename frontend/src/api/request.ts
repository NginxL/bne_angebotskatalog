const API_BASE = '/api';

/** Error of an API call; `detail` is the backend's `{"detail": ...}` message. */
export class ApiError extends Error {
  status: number;
  detail?: string;

  constructor(status: number, statusText: string, detail?: string) {
    super(detail ?? `Request failed (${status} ${statusText})`);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

/** Read the FastAPI `detail` from an error response, if there is one. */
const readDetail = async (response: Response): Promise<string | undefined> => {
  try {
    const body: unknown = await response.json();
    const detail = (body as { detail?: unknown } | null)?.detail;
    if (typeof detail === 'string') return detail;
    // 422 validation errors: [{msg, loc, ...}]
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) => (item as { msg?: unknown })?.msg)
        .filter((msg): msg is string => typeof msg === 'string');
      if (messages.length) return messages.join('; ');
    }
  } catch {
    // not JSON
  }
  return undefined;
};

const authHeader = (authToken?: string): Record<string, string> =>
  authToken ? { Authorization: `Bearer ${authToken}` } : {};

/** JSON bodies get a JSON content type; for `FormData` the browser sets the multipart one. */
const contentTypeHeader = (body: RequestInit['body']): Record<string, string> =>
  body instanceof FormData ? {} : { 'Content-Type': 'application/json' };

/** Call the API. Resolves with the parsed JSON, or `undefined` for 204 No Content. */
export async function request<T>(path: string, init?: RequestInit, authToken?: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...contentTypeHeader(init?.body),
      ...authHeader(authToken),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    throw new ApiError(response.status, response.statusText, await readDetail(response));
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

/** Multipart body with the file in field `file`, as the image endpoints expect. */
export const fileForm = (file: File): FormData => {
  const form = new FormData();
  form.append('file', file);
  return form;
};

export interface Pagination {
  skip?: number;
  limit?: number;
}

/** `?key=value&…` for the defined values in the given order, or an empty string. */
export const queryString = (params: Record<string, string | number | undefined>): string => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
};
