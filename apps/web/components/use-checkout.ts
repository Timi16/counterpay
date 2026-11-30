'use client';

import { useEffect, useState } from 'react';
import { useApi } from '@/lib/api';
import type { Checkout } from '@/lib/types';

const DONE = new Set(['paid', 'expired', 'failed', 'cancelled']);

// Must stay the same object. SWR restarts its timer when refreshInterval changes,
// and the countdown redraws faster than the timer, so it would never fire.
const POLLING = {
  refreshInterval: (latest: Checkout | undefined) => (latest && DONE.has(latest.status) ? 0 : 2_000),
  refreshWhenHidden: true,
  dedupingInterval: 500,
};

/** Live checkout state, with a countdown set by the server's clock. */
export function useCheckout(token: string | null) {
  const result = useApi<Checkout>(token && `/checkout/${token}`, POLLING);
  const [now, setNow] = useState(() => Date.now());
  const [skew, setSkew] = useState(0);
  const serverTime = result.data?.serverTime;
  useEffect(() => {
    if (serverTime) setSkew(Date.parse(serverTime) - Date.now());
  }, [serverTime]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const left = result.data ? Date.parse(result.data.expiresAt) - (now + skew) : 0;
  return { ...result, left };
}
