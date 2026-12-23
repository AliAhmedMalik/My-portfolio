import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type Row = Record<string, any>;

export class ApiError extends Error {
  constructor(public status: number, message: string, public problems: string[] = []) {
    super(message);
  }
}

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'fetch', ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
      body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'The server cannot be reached. Check your connection and try again.');
  }
  if (response.ok) return response;
  const detail = await response.json().then((r) => r.detail).catch(() => null);
  if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('session-ended'));
  if (detail && typeof detail === 'object') throw new ApiError(response.status, detail.message, detail.problems);
  throw new ApiError(response.status, detail || 'Something went wrong on the server. Try again, or contact the administrator.');
}

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await request(method, path, body);
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function download(path: string): Promise<void> {
  const response = await request('GET', path);
  const header = response.headers.get('content-disposition') ?? '';
  const name = decodeURIComponent(header.match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? header.match(/filename="([^"]+)"/)?.[1] ?? 'download');
  const url = URL.createObjectURL(await response.blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const query = (values: Row): string => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) {
    if (Array.isArray(v)) v.forEach((x) => p.append(k, String(x)));
    else if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const useGet = <T = any>(path: string | null, keep = false) =>
  useQuery<T, ApiError>({
    queryKey: [path],
    queryFn: () => api<T>('GET', path!),
    enabled: path !== null,
    placeholderData: keep ? (previous) => previous : undefined,
  });

/** Run a change, then refresh everything on screen. */
export function useSend<V = any, R = any>(send: (values: V) => Promise<R>, done?: (result: R) => void) {
  const client = useQueryClient();
  return useMutation<R, ApiError, V>({
    mutationFn: send,
    onSuccess: async (result) => {
      await client.invalidateQueries();
      done?.(result);
    },
  });
}
