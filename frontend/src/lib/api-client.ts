import type { BackendErrorPayload, LoginResponse, LoginSession } from '@/types/api.types';

const TOKEN_STORAGE_KEY = 'novatech_lms_access_token';
const USER_STORAGE_KEY = 'novatech_lms_user';
const EXPIRES_AT_STORAGE_KEY = 'novatech_lms_expires_at';

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1'
).replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly details?: unknown;

  constructor(message: string, status: number, errorCode = 'UNKNOWN_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.details = details;
  }
}

function decodeJwtExpiryMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(window.atob(padded)) as { exp?: unknown };
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) {
      return payload.exp * 1000;
    }
    return null;
  } catch {
    return null;
  }
}

function purgeLegacyLocalStorage(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
    window.localStorage.removeItem(EXPIRES_AT_STORAGE_KEY);
  } catch {
    // ignore storage access errors
  }
}

// Only the non-secret session identifier and fixed deadline are shared across tabs.
export const SESSION_KEY = 'novatech_lms_session';

export function readSession(): LoginSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const data = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as LoginSession | null;
    if (!data?.id || !Number.isFinite(data.expiresAt)) return null;
    return data;
  } catch {
    return null;
  }
}

export function getSessionExpiryMs(): number | null {
  const session = readSession();
  if (session) return session.expiresAt;
  if (typeof window === 'undefined') return null;
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  return token ? decodeJwtExpiryMs(token) : null;
}

export function hasSession(): boolean {
  if (typeof window === 'undefined') return false;
  const bound = sessionStorage.getItem(SESSION_KEY);
  if (bound && readSession()?.id !== bound) return false;
  const deadline = getSessionExpiryMs();
  return (
    (deadline === null || Date.now() < deadline) &&
    !!(sessionStorage.getItem(TOKEN_STORAGE_KEY) || readSession())
  );
}

function getAccessToken(): string | null {
  if (!hasSession()) return null;
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  if (!token) return null;
  const exp = decodeJwtExpiryMs(token);
  return exp && exp <= Date.now() ? null : token;
}

export function setAccessToken(token: string, session: LoginSession): void {
  purgeLegacyLocalStorage();
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  sessionStorage.setItem(SESSION_KEY, session.id);
  sessionStorage.removeItem(EXPIRES_AT_STORAGE_KEY);
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearAccessToken(): void {
  if (typeof window === 'undefined') return;
  purgeLegacyLocalStorage();
  const bound = sessionStorage.getItem(SESSION_KEY);
  if (bound && bound === readSession()?.id) localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
  sessionStorage.removeItem(EXPIRES_AT_STORAGE_KEY);
}

let refreshing: { id: string; promise: Promise<string> } | undefined;

function unauthorized(): never {
  window.dispatchEvent(new Event('lms:unauthorized'));
  throw new ApiError('Phiên đã hết hạn. Vui lòng đăng nhập lại.', 401, 'AUTH_UNAUTHORIZED');
}

async function renew(session: LoginSession): Promise<string> {
  if (refreshing?.id === session.id) return refreshing.promise;
  const rotate = async () => {
    if (!hasSession() || readSession()?.id !== session.id)
      throw new ApiError('Phiên đã thay đổi.', 401);
    let res: Response;
    try {
      res = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-LMS-Session': session.id },
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new ApiError('Không thể gia hạn phiên. Hãy kiểm tra kết nối mạng.', 0, 'NETWORK_ERROR');
    }
    if (readSession()?.id !== session.id) throw new ApiError('Phiên đã thay đổi.', 401);
    if (res.status === 401) return unauthorized();
    if (!res.ok) throw await parseErrorResponse(res);
    const result = (await res.json()) as LoginResponse;
    const latest = readSession();
    if (latest?.id !== session.id || result.session.id !== session.id)
      throw new ApiError('Phiên đã thay đổi.', 401);
    setAccessToken(result.accessToken, result.session);
    return result.accessToken;
  };
  // One refresh at a time per tab and across tabs sharing the HttpOnly cookie.
  const promise = navigator.locks
    ? Promise.resolve(navigator.locks.request('lms-refresh-' + session.id, rotate))
    : rotate();
  refreshing = { id: session.id, promise };
  try {
    return await promise;
  } finally {
    if (refreshing?.promise === promise) refreshing = undefined;
  }
}

async function authenticatedFetch(
  url: string,
  init: RequestInit,
  skipAuth = false,
): Promise<Response> {
  const isAuth = url.startsWith(buildUrl('/auth/'));
  const attempt = async (token: string | null) => {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', 'Bearer ' + token);
    try {
      return await fetch(url, { ...init, headers, credentials: isAuth ? 'include' : 'omit' });
    } catch {
      throw new ApiError(
        'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng.',
        0,
        'NETWORK_ERROR',
      );
    }
  };
  if (skipAuth) return attempt(null);
  const session = readSession();
  if (session && !hasSession()) return unauthorized();
  const token = getAccessToken();
  const expiry = token && decodeJwtExpiryMs(token);
  const nearExpiry = expiry && expiry - Date.now() < 60000;
  const refreshFirst = session && (!token || nearExpiry);
  const used = refreshFirst ? await renew(session) : token;
  const res = await attempt(used);
  if (readSession()?.id !== session?.id) throw new ApiError('Phiên đã thay đổi.', 409);
  if (res.status !== 401 || !session || refreshFirst) return res;
  const latest = getAccessToken();
  return attempt(latest && latest !== used ? latest : await renew(session));
}

export function getStoredUserRaw(): string | null {
  if (typeof window === 'undefined') return null;
  if (!getAccessToken()) return null;
  return window.sessionStorage.getItem(USER_STORAGE_KEY);
}

export function setStoredUserRaw(json: string): void {
  if (typeof window === 'undefined') return;
  purgeLegacyLocalStorage();
  window.sessionStorage.setItem(USER_STORAGE_KEY, json);
}

type QueryParams = Record<string, string | number | boolean | null | undefined>;

function buildUrl(endpoint: string, params?: QueryParams): string {
  const cleanEndpoint = endpoint.startsWith('http')
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  if (!params) return cleanEndpoint;

  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `${cleanEndpoint}?${qs}` : cleanEndpoint;
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let payload: Partial<BackendErrorPayload> | null = null;
  try {
    payload = (await res.json()) as Partial<BackendErrorPayload>;
  } catch {
    payload = null;
  }

  const rawMessage = payload?.message;
  const message = Array.isArray(rawMessage)
    ? rawMessage.join('; ')
    : typeof rawMessage === 'string' && rawMessage.trim()
      ? rawMessage
      : `Yêu cầu thất bại với mã trạng thái ${res.status}.`;

  const errorCode = payload?.errorCode || `HTTP_${res.status}`;
  return new ApiError(message, res.status, errorCode, payload?.details);
}

function broadcastAuthException(err: ApiError, endpoint: string): void {
  if (typeof window === 'undefined') return;
  const isLoginEndpoint = endpoint.includes('/auth/login');
  const isChangePasswordEndpoint = endpoint.includes('/auth/change-password');

  if (err.status === 401 && !isLoginEndpoint && !isChangePasswordEndpoint) {
    window.dispatchEvent(new CustomEvent('lms:unauthorized'));
  } else if (err.status === 403 && err.errorCode === 'AUTH_MUST_CHANGE_PASSWORD') {
    window.dispatchEvent(new CustomEvent('lms:must-change-password'));
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  params?: QueryParams;
  body?: unknown;
  isFormData?: boolean;
  skipAuth?: boolean;
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', params, body, isFormData = false, skipAuth = false } = options;

  const headers: Record<string, string> = {};
  let fetchBody: BodyInit | undefined;
  if (body !== undefined) {
    if (isFormData && body instanceof FormData) {
      fetchBody = body;
    } else {
      headers['Content-Type'] = 'application/json';
      fetchBody = JSON.stringify(body);
    }
  }

  const res = await authenticatedFetch(
    buildUrl(endpoint, params),
    { method, headers, body: fetchBody },
    skipAuth || endpoint === '/auth/login',
  );

  if (!res.ok) {
    const err = await parseErrorResponse(res);
    broadcastAuthException(err, endpoint);
    throw err;
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}

export function apiGet<T>(endpoint: string, params?: QueryParams): Promise<T> {
  return request<T>(endpoint, { method: 'GET', params });
}

export function apiPost<T>(endpoint: string, body?: unknown): Promise<T> {
  return request<T>(endpoint, { method: 'POST', body });
}

export function apiPut<T>(endpoint: string, body?: unknown): Promise<T> {
  return request<T>(endpoint, { method: 'PUT', body });
}

export function apiPatch<T>(endpoint: string, body?: unknown): Promise<T> {
  return request<T>(endpoint, { method: 'PATCH', body });
}

export function apiDelete<T>(endpoint: string): Promise<T> {
  return request<T>(endpoint, { method: 'DELETE' });
}

export function apiUpload<T>(
  endpoint: string,
  formData: FormData,
  method: 'POST' | 'PUT' = 'POST',
): Promise<T> {
  return request<T>(endpoint, { method, body: formData, isFormData: true });
}

export async function apiBlob(endpoint: string, params?: QueryParams): Promise<Blob> {
  const res = await authenticatedFetch(buildUrl(endpoint, params), { method: 'GET' });

  if (!res.ok) {
    const err = await parseErrorResponse(res);
    broadcastAuthException(err, endpoint);
    throw err;
  }

  return res.blob();
}
