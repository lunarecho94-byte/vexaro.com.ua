/**
 * Order traffic source ("where did the buyer come from").
 *
 * The browser records a "touch" whenever a visitor lands on the site from
 * somewhere identifiable (UTM tags, an ad click id, or another site as the
 * referrer). We keep the first and the latest such touch in localStorage,
 * send both with the order, and the server turns them into one readable line
 * for the Telegram notification and the orders file.
 *
 * Everything here is pure (no window/document access) so it can be shared by
 * the client tracker and the API route, and tested in plain Node.
 */

export interface TrafficTouch {
  /** utm_* tags, if present */
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  /** Ad click ids */
  fbclid?: boolean;
  gclid?: boolean;
  ttclid?: boolean;
  /** Host of the external referrer, e.g. "www.google.com" */
  referrer?: string;
  /** In-app browser detected from the user agent */
  app?: 'instagram' | 'facebook' | 'telegram' | 'tiktok';
  /** First page of the visit, without query string */
  landing?: string;
  /** ISO time of the touch */
  at?: string;
}

export interface TrafficSourcePayload {
  first?: TrafficTouch;
  last?: TrafficTouch;
}

export const TRAFFIC_STORAGE_KEY = 'vexaro_traffic_v1';
/** A first touch older than this is replaced by a new one. */
export const FIRST_TOUCH_MAX_AGE_DAYS = 30;

const clip = (v: unknown, max = 120): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
  return s || undefined;
};

/** Detect an in-app browser from the user agent string. */
export function detectApp(userAgent: string | undefined | null): TrafficTouch['app'] {
  const ua = userAgent || '';
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) return 'facebook';
  if (/Telegram/i.test(ua)) return 'telegram';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'tiktok';
  return undefined;
}

/**
 * Build a touch from the landing URL, referrer and user agent.
 * Returns null when the visit carries no source signal (direct visit or an
 * internal navigation), so a direct return visit never hides a real source.
 */
export function touchFromLanding(
  href: string,
  referrer: string | undefined | null,
  userAgent: string | undefined | null,
  siteHost: string,
  now: Date = new Date()
): TrafficTouch | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const p = url.searchParams;
  const touch: TrafficTouch = {
    utmSource: clip(p.get('utm_source'), 60),
    utmMedium: clip(p.get('utm_medium'), 60),
    utmCampaign: clip(p.get('utm_campaign')),
    utmContent: clip(p.get('utm_content')),
    utmTerm: clip(p.get('utm_term')),
    fbclid: p.has('fbclid') || undefined,
    gclid: p.has('gclid') || p.has('gbraid') || p.has('wbraid') || undefined,
    ttclid: p.has('ttclid') || undefined,
  };

  if (referrer) {
    try {
      const refHost = new URL(referrer).hostname.toLowerCase();
      const own = siteHost.toLowerCase().replace(/^www\./, '');
      if (refHost && refHost.replace(/^www\./, '') !== own) touch.referrer = clip(refHost, 80);
    } catch {
      /* ignore malformed referrer */
    }
  }

  const hasSignal =
    touch.utmSource || touch.utmMedium || touch.utmCampaign || touch.fbclid || touch.gclid ||
    touch.ttclid || touch.referrer;
  const app = detectApp(userAgent);
  // An in-app browser on its own is a signal only on the very first page
  // (no internal referrer): someone tapped a link inside that app.
  if (!hasSignal && !(app && !referrer)) return null;

  touch.app = app;
  touch.landing = clip(url.pathname, 120);
  touch.at = now.toISOString();
  return touch;
}

/** Merge a new touch into what the browser already stored. */
export function mergeTouch(
  stored: TrafficSourcePayload | null | undefined,
  touch: TrafficTouch | null,
  now: Date = new Date()
): TrafficSourcePayload {
  const prev: TrafficSourcePayload = stored && typeof stored === 'object' ? stored : {};
  if (!touch) return prev;
  const firstAt = prev.first?.at ? Date.parse(prev.first.at) : NaN;
  const firstExpired =
    !prev.first || !Number.isFinite(firstAt) ||
    now.getTime() - firstAt > FIRST_TOUCH_MAX_AGE_DAYS * 24 * 3600 * 1000;
  return { first: firstExpired ? touch : prev.first, last: touch };
}

/** Validate and trim whatever the browser sent with the order. */
export function sanitizeTouch(raw: unknown): TrafficTouch | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const apps = ['instagram', 'facebook', 'telegram', 'tiktok'] as const;
  const t: TrafficTouch = {
    utmSource: clip(r.utmSource, 60),
    utmMedium: clip(r.utmMedium, 60),
    utmCampaign: clip(r.utmCampaign),
    utmContent: clip(r.utmContent),
    utmTerm: clip(r.utmTerm),
    fbclid: r.fbclid === true || undefined,
    gclid: r.gclid === true || undefined,
    ttclid: r.ttclid === true || undefined,
    referrer: clip(r.referrer, 80),
    app: apps.find((a) => a === r.app),
    landing: clip(r.landing, 120),
    at: typeof r.at === 'string' && Number.isFinite(Date.parse(r.at)) ? new Date(r.at).toISOString() : undefined,
  };
  (Object.keys(t) as (keyof TrafficTouch)[]).forEach((k) => t[k] === undefined && delete t[k]);
  return Object.keys(t).length ? t : undefined;
}

export function sanitizeTrafficSource(raw: unknown): TrafficSourcePayload | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const first = sanitizeTouch(r.first);
  const last = sanitizeTouch(r.last);
  if (!first && !last) return undefined;
  return { ...(first ? { first } : {}), ...(last ? { last } : {}) };
}

const has = (v: string | undefined, re: RegExp) => !!v && re.test(v);

/** Short human label for one touch, in Ukrainian (as the notifications are). */
export function describeTouch(t: TrafficTouch | undefined): string {
  if (!t) return 'Прямий захід';
  const src = (t.utmSource || '').toLowerCase();
  const med = (t.utmMedium || '').toLowerCase();
  const ref = (t.referrer || '').toLowerCase();
  const paid = has(med, /^(paid|cpc|ppc|cpm|ads?|paid_?social|paidsocial)$/);
  const campaign = t.utmCampaign ? ` · ${t.utmCampaign}` : '';
  const ad = t.utmContent ? ` · ${t.utmContent}` : '';

  const metaSrc = has(src, /^(facebook|fb|instagram|ig|meta|an|audience_network|messenger)$/);
  if ((metaSrc && paid) || (metaSrc && t.fbclid) || (src === 'meta')) {
    const place =
      has(src, /^(instagram|ig)$/) || t.app === 'instagram' ? ' (Instagram)'
      : has(src, /^(facebook|fb)$/) || t.app === 'facebook' ? ' (Facebook)' : '';
    return `Реклама Meta${place}${campaign}${ad}`;
  }
  if (has(src, /^(telegram|tg)$/) || /(^|\.)t\.me$|telegram\.(org|me)$/.test(ref) || (!src && t.app === 'telegram')) {
    const what = med === 'channel' ? 'Telegram-канал' : 'Telegram';
    const auto = t.utmCampaign === 'autopost' ? ' (кнопка «Купити на сайті»)' : campaign;
    return `${what}${auto}`;
  }
  if (has(src, /^(instagram|ig)$/) || /(^|\.)instagram\.com$/.test(ref) || (!src && t.app === 'instagram')) {
    return t.fbclid && !src ? 'Instagram (посилання або реклама Meta)' : `Instagram${campaign}`;
  }
  if (has(src, /^(facebook|fb)$/) || /(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(ref) || (!src && t.app === 'facebook')) {
    return t.fbclid && !src ? 'Facebook (посилання або реклама Meta)' : `Facebook${campaign}`;
  }
  if (t.fbclid) return 'Facebook/Instagram (посилання або реклама Meta)';
  if (has(src, /^(tiktok|tt)$/) || t.ttclid || /(^|\.)tiktok\.com$/.test(ref) || t.app === 'tiktok') {
    return t.ttclid || paid ? `Реклама TikTok${campaign}` : `TikTok${campaign}`;
  }
  if (t.gclid || (src === 'google' && paid)) return `Реклама Google${campaign}`;
  if (src === 'google' || /(^|\.)google\.[a-z.]+$/.test(ref)) return 'Пошук Google';
  if (/(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com|yandex\.[a-z]+|ecosia\.org)$/.test(ref)) {
    return `Пошук (${ref.replace(/^www\./, '')})`;
  }
  if (src) return `${t.utmSource}${t.utmMedium ? ` / ${t.utmMedium}` : ''}${campaign}`;
  if (ref) return `Сайт ${ref.replace(/^www\./, '')}`;
  return 'Прямий захід';
}

function ago(at: string | undefined, now: Date): string {
  if (!at) return '';
  const ms = now.getTime() - Date.parse(at);
  if (!Number.isFinite(ms) || ms < 0) return '';
  const min = Math.round(ms / 60000);
  if (min < 60) return `${Math.max(min, 1)} хв тому`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} год тому`;
  return `${Math.round(h / 24)} дн тому`;
}

/**
 * One readable line for the notification, e.g.
 * "Telegram-канал (кнопка «Купити на сайті») · зайшов 5 хв тому"
 * plus the first visit when it came from somewhere else.
 */
export function describeTrafficSource(
  src: TrafficSourcePayload | undefined,
  now: Date = new Date()
): { label: string; firstLabel?: string; text: string } {
  if (!src || (!src.first && !src.last)) {
    return { label: 'Прямий захід або не визначено', text: 'Прямий захід або не визначено' };
  }
  const last = src.last || src.first;
  const label = describeTouch(last);
  const when = ago(last?.at, now);
  let text = when ? `${label} · захід ${when}` : label;
  let firstLabel: string | undefined;
  if (src.first && src.last && src.first.at !== src.last.at) {
    firstLabel = describeTouch(src.first);
    if (firstLabel !== label) {
      const fWhen = ago(src.first.at, now);
      text += ` (перший візит: ${firstLabel}${fWhen ? `, ${fWhen}` : ''})`;
    }
  }
  return { label, firstLabel, text };
}
