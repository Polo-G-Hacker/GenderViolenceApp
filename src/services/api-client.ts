/**
 * The one place that calls the SafeVoice backend.
 * Screens and services use `postJson`; they never call `fetch` themselves.
 */

/** Set in the `.env.local` file at the project root (see `.env.local.example`). */
const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

/** An error answered by the backend, e.g. code "EMAIL_IN_USE", with optional field messages. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
    readonly data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

const OFFLINE_MESSAGE = "We can't reach SafeVoice right now. Check your connection and try again.";

export async function postJson<T>(path: string, body: unknown, timeoutMs = 15_000): Promise<T> {
  if (!API_URL) {
    throw new ApiError('The app is not connected to the server (EXPO_PUBLIC_API_URL is missing).', 'NO_API_URL', 0);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(OFFLINE_MESSAGE, 'NETWORK', 0);
  } finally {
    clearTimeout(timer);
  }

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const { code = 'SERVER_ERROR', message = 'Something went wrong. Please try again.', fields, ...data } =
      json.error ?? {};
    throw new ApiError(message, code, response.status, fields ?? {}, data);
  }
  return json as T;
}
