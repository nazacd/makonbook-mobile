import type { paths } from './schema';
import type { ErrorCode } from './types';

// Not a secret: it is the public API address. Override it for local work with
// EXPO_PUBLIC_API_URL in `.env` (e.g. http://192.168.1.10:8080).
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://api.makonbook.uz').replace(/\/+$/, '');

/** A full address for a path the API hands out (`photo_url`, `logo_url`, `cover_url`): those need no token. */
export const apiUrl = (path: string | null | undefined): string | null => (path ? API_URL + path : null);

const TIMEOUT_MS = 15_000;

/** A call's own time limit, for the few the server takes long over (Mako explaining a mistake: up to a minute). */
type CallOptions = { timeoutMs?: number };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly requestId?: string,
    /** Seconds, from Retry-After on 429s. */
    readonly retryAfter?: number,
    /** For a rejected form: what is wrong, per field. */
    readonly fields?: Record<string, string>,
    /** The whole error answer, for the few codes that carry more than a message (409 practice_open: the open set). */
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Worth retrying automatically: the server or the network had a moment. */
  get transient(): boolean {
    return this.code === 'network' || this.code === 'timeout' || this.status >= 500;
  }
}

// The session token lives here so every request can use it without threading
// it through React. src/lib/auth/session.tsx is its only writer.
let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

/**
 * For work that takes several requests (uploads, syncs): call at the start,
 * then check before each write that the person it started for is still the
 * one signed in.
 */
export function sameSession(): () => boolean {
  const at = authToken;
  return () => at !== null && authToken === at;
}

/** The header that signs a request the client can't make itself: a file downloaded straight to disk. */
export function authHeaders(): Record<string, string> {
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

/** Called when the server says the session is gone (any 401 on an authenticated call). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function request<T>(method: Method, path: string, body?: unknown, raw?: RawBody, options?: CallOptions): Promise<T> {
  const token = authToken;
  try {
    return await send<T>(method, path, body, token, raw, options);
  } catch (e) {
    // Only a 401 for the token that is still current ends the session; a late
    // answer to a request made before signing in again must not.
    if (e instanceof ApiError && e.status === 401 && token && token === authToken) unauthorizedHandler?.();
    throw e;
  }
}

/** A request with a token of its own (a parent's, for one child), or none. It never touches the signed-in session. */
export function requestAs<T>(token: string | null, method: Method, path: string, body?: unknown): Promise<T> {
  return send<T>(method, path, body, token);
}

/**
 * A read of something an older API may not have, or that isn't for this
 * person: 404 and 403 answer null. As data, not as an error: a query that
 * failed goes back to "pending" each time another screen reads it, and what is
 * drawn by it would come and go.
 */
export async function requestOrNone<T>(path: string): Promise<T | null> {
  try {
    return await request<T>('GET', path);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null;
    throw e;
  }
}

/** A body that isn't JSON: a picture's bytes, sent as they are. */
export type RawBody = { bytes: ArrayBuffer | Uint8Array | Blob; contentType: string };

async function send<T>(method: Method, path: string, body: unknown, token: string | null, raw?: RawBody, options?: CallOptions): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (raw) headers['Content-Type'] = raw.contentType;
  else if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: raw ? (raw.bytes as BodyInit) : body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw controller.signal.aborted
      ? new ApiError(0, 'timeout', 'The server took too long to answer.')
      : new ApiError(0, 'network', 'No connection to the server.');
  } finally {
    clearTimeout(timer);
  }

  if (res.ok) {
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  const requestId = res.headers.get('X-Request-ID') ?? undefined;
  const retryAfter = Number(res.headers.get('Retry-After')) || undefined;
  let code: ErrorCode = 'unknown';
  let message = `Request failed (${res.status}).`;
  let fields: Record<string, string> | undefined;
  let payload: { error?: { code?: ErrorCode; message?: string; fields?: Record<string, string> } } | undefined;
  try {
    payload = (await res.json()) as typeof payload;
    if (payload?.error?.code) code = payload.error.code;
    if (payload?.error?.message) message = payload.error.message;
    fields = payload?.error?.fields;
  } catch {
    // Not our JSON envelope (a proxy error page); keep the generic message.
  }

  throw new ApiError(res.status, code, message, requestId, retryAfter, fields, payload);
}

// --- Calls checked against the contract ------------------------------------
//
// api.GET('/v1/competitions/{id}', { params: { path: { id } } }) and its
// siblings take a path from api/openapi.yaml (through the generated
// schema.d.ts) and know that path's parameters, body and answer, so a call
// that doesn't match the contract doesn't compile. They go through the same
// request() as everything else: the same token, 401 handling and ApiError.
// The call shape is openapi-fetch's, which the web app uses, so its API
// modules port over line for line; here the answer is returned directly.

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** The contract's description of one path and method. */
type Operation<P extends keyof paths, M extends HttpMethod> = NonNullable<paths[P][M]>;

/** Paths that have the method. */
type PathsWith<M extends HttpMethod> = { [P in keyof paths]: [Operation<P, M>] extends [never] ? never : P }[keyof paths];

type PathParams<O> = O extends { parameters: { path: infer T } } ? T : undefined;
type QueryParams<O> = O extends { parameters: { query: infer T } } ? T : O extends { parameters: { query?: infer T } } ? T | undefined : undefined;
type JsonBody<O> = O extends { requestBody: { content: { 'application/json': infer B } } }
  ? B
  : O extends { requestBody?: infer R }
    ? [NonNullable<R>] extends [never]
      ? undefined
      : NonNullable<R> extends { content: { 'application/json': infer B } }
        ? B | undefined
        : undefined
    : undefined;

/** What a successful call answers with: the JSON of its 200 or 201, or nothing (204). */
export type Answer<O> = O extends { responses: infer R }
  ? { [S in keyof R]: S extends 200 | 201 ? (R[S] extends { content: { 'application/json': infer D } } ? D : undefined) : never }[keyof R] extends infer U
    ? [U] extends [never]
      ? undefined
      : U
    : never
  : never;

type ParamsInit<O> = [PathParams<O>] extends [undefined]
  ? [NonNullable<QueryParams<O>>] extends [never]
    ? { params?: never }
    : undefined extends QueryParams<O>
      ? { params?: { query?: NonNullable<QueryParams<O>> } }
      : { params: { query: QueryParams<O> } }
  : { params: { path: PathParams<O>; query?: NonNullable<QueryParams<O>> } };
type BodyInitOf<O> = [JsonBody<O>] extends [undefined] ? { body?: never } : undefined extends JsonBody<O> ? { body?: NonNullable<JsonBody<O>> } : { body: JsonBody<O> };
type Init<O> = ParamsInit<O> & BodyInitOf<O> & CallOptions;
/** The second argument can be left out when nothing in it is required. */
type Args<O> = object extends Init<O> ? [init?: Init<O>] : [init: Init<O>];

type LooseInit = { params?: { path?: Record<string, unknown>; query?: Record<string, unknown> }; body?: unknown } & CallOptions;

/** "/v1/x/{id}" with its path parameters filled in and its query appended. */
export function buildPath(path: string, init?: LooseInit): string {
  const filled = path.replace(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(String(init?.params?.path?.[name] ?? '')));
  const query: string[] = [];
  for (const [key, value] of Object.entries(init?.params?.query ?? {})) {
    if (value === undefined || value === null) continue;
    for (const one of Array.isArray(value) ? value : [value]) query.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(one))}`);
  }
  return query.length ? `${filled}?${query.join('&')}` : filled;
}

function typed<M extends HttpMethod>(method: M) {
  return <P extends PathsWith<M>>(path: P, ...[init]: Args<Operation<P, M>>): Promise<Answer<Operation<P, M>>> => {
    const loose = init as LooseInit | undefined;
    return request(method.toUpperCase() as Method, buildPath(path, loose), loose?.body, undefined, loose?.timeoutMs == null ? undefined : { timeoutMs: loose.timeoutMs });
  };
}

export const api = {
  // Checked against the contract: use these.
  GET: typed('get'),
  POST: typed('post'),
  PUT: typed('put'),
  PATCH: typed('patch'),
  DELETE: typed('delete'),
  // Older calls, typed by hand at the call site.
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
};

/** The answer of a contract path and method, for naming a type: `ResponseOf<'/v1/me/goals', 'get'>`. */
export type ResponseOf<P extends keyof paths, M extends HttpMethod> = Answer<Operation<P, M>>;
