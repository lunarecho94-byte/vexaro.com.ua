'use client';

import { useEffect } from 'react';
import {
  TRAFFIC_STORAGE_KEY,
  TrafficSourcePayload,
  mergeTouch,
  touchFromLanding,
} from '@/lib/traffic-source';

/** Read what this browser remembers about where the visitor came from. */
export function readTrafficSource(): TrafficSourcePayload | undefined {
  try {
    const raw = window.localStorage.getItem(TRAFFIC_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as TrafficSourcePayload) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Runs once per full page load (the first page of a visit) and remembers the
 * source of the visit. Client-side navigation inside the site does not re-run
 * it, so internal clicks never overwrite the real source.
 */
export function TrafficSourceTracker() {
  useEffect(() => {
    try {
      const touch = touchFromLanding(
        window.location.href,
        document.referrer,
        navigator.userAgent,
        window.location.hostname
      );
      if (!touch) return;
      const merged = mergeTouch(readTrafficSource(), touch);
      window.localStorage.setItem(TRAFFIC_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      /* storage blocked: the order simply goes without a source */
    }
  }, []);
  return null;
}
