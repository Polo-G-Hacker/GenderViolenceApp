/**
 * The one place that calls the SafeVoice backend.
 * Services use `getJson`, `postJson`, `patchJson` and `deleteJson`; screens never call `fetch` themselves.
 * With `{ auth: true }`, the signed-in user's Firebase ID token is sent, so the backend
 * knows who is asking (see backend/src/middleware/require-auth.js).
 */
import { auth } from '@/lib/firebase';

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

type Options = { auth?: boolean; timeoutMs?: number };

async function request<T>(method: string, path: string, body: unknown, options: Options = {}): Promise<T> {
  if (!API_URL) {
    throw new ApiError('The app is not connected to the server (EXPO_PUBLIC_API_URL is missing).', 'NO_API_URL', 0);
  }

  const headers: Record<string, string> = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (options.auth) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new ApiError('Please sign in again.', 'NOT_SIGNED_IN', 401);
    headers.authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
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

export const getJson = <T>(path: string, options?: Options) => request<T>('GET', path, undefined, options);
export const postJson = <T>(path: string, body: unknown, options?: Options) => request<T>('POST', path, body, options);
export const patchJson = <T>(path: string, body: unknown, options?: Options) => request<T>('PATCH', path, body, options);
export const deleteJson = <T>(path: string, options?: Options) => request<T>('DELETE', path, undefined, options);
