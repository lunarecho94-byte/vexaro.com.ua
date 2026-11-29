import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';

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

async function getOptimizedImage(url: string, width: number, quality: number): Promise<Buffer> {
  const key = crypto.createHash('sha1').update(`${url}|${width}|${quality}`).digest('hex');
  const cachePath = path.join(CACHE_DIR, `${key}.webp`);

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
      outBuf = await sharp(rawBuf)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality })
        .toBuffer();
    } catch {
      // Fallback to original buffer if sharp cannot decode an exotic format
      return rawBuf;
    }

    try {
      await fs.promises.mkdir(CACHE_DIR, { recursive: true });
      const tmpPath = `${cachePath}.${process.pid}.${Date.now()}.tmp`;
      await fs.promises.writeFile(tmpPath, outBuf);
      await fs.promises.rename(tmpPath, cachePath);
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
  const quality = Math.max(50, Math.min(90, Math.round(rawQuality || 80)));

  try {
    const buf = await getOptimizedImage(parsed.toString(), width, quality);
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
