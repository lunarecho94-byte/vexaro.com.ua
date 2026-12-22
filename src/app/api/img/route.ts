import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import sharp, { type OverlayOptions, type Sharp } from 'sharp';

// Keep libvips memory minimal in small container environments
sharp.cache(false);
sharp.concurrency(2);

const ALLOWED_BUCKETS = [64, 256, 384, 640, 828, 1080, 1200];
const MAX_ATTEMPTS = 4;
const CACHE_DIR = fs.existsSync('/app/storage')
  ? '/app/storage/img-cache'
  : path.join(os.tmpdir(), 'vexaro-img-cache');

const inFlight = new Map<string, Promise<Buffer>>();

function isAllowedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'easydrop.one' || h.endsWith('.easydrop.one');
}

function snapWidth(rawW: number): number {
  const target = Math.max(64, Math.min(1200, rawW || 640));
  for (const b of ALLOWED_BUCKETS) {
    if (b >= target) return b;
  }
  return ALLOWED_BUCKETS[ALLOWED_BUCKETS.length - 1];
}

async function fetchWithRetry(url: string): Promise<Buffer> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
        signal: controller.signal,
        cache: 'no-store',
      });

      if (res.ok) {
        const arr = await res.arrayBuffer();
        const buf = Buffer.from(arr);
        if (buf.length > 100) {
          return buf;
        }
        lastError = new Error(`Empty image payload (${buf.length} bytes)`);
      } else {
        lastError = new Error(`Upstream HTTP ${res.status}`);
      }
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timeoutId);
    }

    if (attempt < MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, 120 * attempt));
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to fetch upstream image');
}

// Every product frame on the site is square, supplier photos are not. Turn each photo into an
// exact square without cutting the shoe: tall photos lose spare top/bottom background, wide ones
// (where cropping would cut the toe or heel) get their own background continued above and below.
const SQUARE_VERSION = 'sq1';
const MIN_ASPECT = 0.5; // never crop away more than half of a photo's height

async function toSquare(input: Buffer, size: number): Promise<Sharp> {
  const { data, info } = await sharp(input)
    .rotate()
    .flatten({ background: '#ffffff' })
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  const raw = { width: info.width, height: info.height, channels: info.channels };
  let { width: w, height: h } = info;
  const side = Math.min(size, Math.max(w, h));

  if (w <= h && w / h >= MIN_ASPECT) {
    return sharp(data, { raw }).resize(side, side, { fit: 'cover', position: 'centre' });
  }

  // Drop a thin rim first: some photos have a dark line baked into the edge
  let left = Math.round(w * 0.006);
  let top = Math.round(h * 0.006);
  w -= left * 2;
  h -= top * 2;
  if (w / h < MIN_ASPECT) {
    const cropped = Math.round(w / MIN_ASPECT);
    top += Math.round((h - cropped) / 2);
    h = cropped;
  }
  const wide = w >= h;
  const fitW = wide ? side : Math.round((side * w) / h);
  const fitH = wide ? Math.round((side * h) / w) : side;
  const photo = await sharp(data, { raw })
    .extract({ left, top, width: w, height: h })
    .resize(fitW, fitH, { fit: 'fill' })
    .png({ compressionLevel: 1 })
    .toBuffer();
  const padA = Math.floor((side - (wide ? fitH : fitW)) / 2);
  const padB = side - (wide ? fitH : fitW) - padA;
  if (padA + padB === 0) return sharp(photo);

  // Continue the edge rows/columns outwards, softened so that details do not turn into stripes
  const band = async (atStart: boolean, pad: number) => {
    const strip = await sharp(photo)
      .extract(
        wide
          ? { left: 0, top: atStart ? 0 : fitH - 2, width: fitW, height: 2 }
          : { left: atStart ? 0 : fitW - 2, top: 0, width: 2, height: fitH }
      )
      .resize(wide ? 24 : 1, wide ? 1 : 24, { fit: 'fill' })
      .png()
      .toBuffer();
    return sharp(strip)
      .resize(wide ? side : pad, wide ? pad : side, { fit: 'fill', kernel: 'cubic' })
      .png({ compressionLevel: 1 })
      .toBuffer();
  };
  const layers: OverlayOptions[] = [
    { input: photo, left: wide ? 0 : padA, top: wide ? padA : 0 },
  ];
  if (padA > 0) layers.push({ input: await band(true, padA), left: 0, top: 0 });
  if (padB > 0) {
    layers.push({
      input: await band(false, padB),
      left: wide ? 0 : side - padB,
      top: wide ? side - padB : 0,
    });
  }
  return sharp({ create: { width: side, height: side, channels: 3, background: '#ffffff' } }).composite(layers);
}

function cacheFile(id: string): string {
  return path.join(CACHE_DIR, `${crypto.createHash('sha1').update(id).digest('hex')}.webp`);
}

async function getOptimizedImage(
  url: string,
  width: number,
  quality: number,
  square: boolean
): Promise<Buffer> {
  const plainId = `${url}|${width}|${quality}`;
  const key = square ? `${plainId}|${SQUARE_VERSION}` : plainId;
  const cachePath = cacheFile(key);

  try {
    if (fs.existsSync(cachePath)) {
      return await fs.promises.readFile(cachePath);
    }
  } catch {
    // Ignore cache read error and regenerate
  }

  const existing = inFlight.get(key);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    const rawBuf = await fetchWithRetry(url);
    let outBuf: Buffer;
    try {
      const pipeline = square
        ? await toSquare(rawBuf, width)
        : sharp(rawBuf).rotate().resize({ width, withoutEnlargement: true });
      outBuf = await pipeline.webp({ quality }).toBuffer();
    } catch {
      // Fallback to original buffer if sharp cannot decode an exotic format
      return rawBuf;
    }

    try {
      await fs.promises.mkdir(CACHE_DIR, { recursive: true });
      const tmpPath = `${cachePath}.${process.pid}.${Date.now()}.tmp`;
      await fs.promises.writeFile(tmpPath, outBuf);
      await fs.promises.rename(tmpPath, cachePath);
      // The square version replaces the old uncropped one: free its disk space
      if (square) await fs.promises.rm(cacheFile(plainId), { force: true });
    } catch {
      // Cache write failure should not block serving the image
    }

    return outBuf;
  })();

  inFlight.set(key, task);
  try {
    return await task;
  } finally {
    inFlight.delete(key);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawUrl = searchParams.get('url') || '';
  const rawWidth = Number(searchParams.get('w') || 640);
  const rawQuality = Number(searchParams.get('q') || 80);

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
  }

  if (parsed.protocol !== 'https:' || !isAllowedHost(parsed.hostname)) {
    return NextResponse.json({ error: 'Forbidden host' }, { status: 403 });
  }

  const width = snapWidth(rawWidth);
  const square = searchParams.get('sq') === '1';
  const quality = Math.max(50, Math.min(90, Math.round(rawQuality || 80)));

  try {
    const buf = await getOptimizedImage(parsed.toString(), width, quality, square);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(buf.length),
        'Cache-Control': 'public, max-age=2592000, stale-while-revalidate=86400',
      },
    });
  } catch (err) {
    console.error('Image proxy error for', rawUrl, err);
    return NextResponse.json({ error: 'Failed to load image' }, { status: 502 });
  }
}
