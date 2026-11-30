'use client';

import useSWR, { type SWRConfiguration } from 'swr';
import type { ApiErrorBody } from './types';

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      headers: {
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiFailure(0, 'offline', 'No connection. Check your internet and try again.');
  }
  const data: unknown = response.headers.get('content-type')?.includes('json')
    ? await response.json()
    : null;
  if (!response.ok) {
    const error = (data as Partial<ApiErrorBody> | null)?.error;
    // Better Auth puts its message at the top level.
    const top = data as { code?: string; message?: string } | null;
    const message = error?.message ?? top?.message;
    throw new ApiFailure(
      response.status,
      error?.code ?? top?.code ?? 'request_failed',
      response.status === 429 && !error && !top?.code
        ? 'Too many tries. Wait a minute and try again.'
        : (message ?? 'Something went wrong. Try again.'),
    );
  }
  return data as T;
}

export function useApi<T>(path: string | null, options?: SWRConfiguration<T, ApiFailure>) {
  return useSWR<T, ApiFailure>(path, (p: string) => api<T>(p), {
    // Coming back from a wallet must show the truth straight away.
    revalidateOnFocus: true,
    shouldRetryOnError: (error) => error.status === 0 || error.status >= 500,
    ...options,
  });
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
