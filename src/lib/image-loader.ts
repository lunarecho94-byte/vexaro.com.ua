'use client';

const ALLOWED_WIDTHS = [64, 256, 384, 640, 828, 1080, 1200];

function snapWidth(width: number): number {
  const w = Math.max(64, Math.min(1200, width || 640));
  for (const b of ALLOWED_WIDTHS) {
    if (b >= w) return b;
  }
  return ALLOWED_WIDTHS[ALLOWED_WIDTHS.length - 1];
}

export default function imageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  if (!src || !src.startsWith('http')) {
    return src;
  }

  // Frames are square, so photos are requested as squares; `<url>#full` asks for the whole photo
  const full = src.endsWith('#full');
  const url = full ? src.slice(0, -'#full'.length) : src;
  const w = snapWidth(width);
  const q = quality || 80;
  return `/api/img?url=${encodeURIComponent(url)}&w=${w}&q=${q}${full ? '' : '&sq=1'}`;
}
