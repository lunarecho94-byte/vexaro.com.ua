'use client';

import React, { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
  kind: 'dot' | 'crystal' | 'sparkle';
  tint: string;
}

const SPARKLE_TINTS = [
  'rgba(245, 158, 11, ', // rich New Year gold
  'rgba(16, 185, 129, ', // VEXARO emerald
  'rgba(14, 165, 233, ', // frosty sky blue
  'rgba(244, 63, 94, ',  // holiday ruby
];

// Hardware-accelerated CSS fallback crystals so animations remain crisp on every phone & WebView
const CSS_FLAKES: Array<{
  left: string;
  size: number;
  dur: string;
  delay: string;
  drift: string;
  color: string;
  glyph: string;
}> = [
  { left: '6%', size: 13, dur: '10s', delay: '-2s', drift: '18px', color: '#0ea5e9', glyph: '❄' },
  { left: '16%', size: 10, dur: '12.5s', delay: '-6s', drift: '-16px', color: '#f59e0b', glyph: '✦' },
  { left: '27%', size: 15, dur: '11.5s', delay: '-4s', drift: '22px', color: '#38bdf8', glyph: '❄' },
  { left: '39%', size: 11, dur: '9.5s', delay: '-7s', drift: '-20px', color: '#10b981', glyph: '✦' },
  { left: '51%', size: 14, dur: '13s', delay: '-1s', drift: '16px', color: '#0284c7', glyph: '❅' },
  { left: '63%', size: 10, dur: '10.5s', delay: '-5s', drift: '-18px', color: '#f43f5e', glyph: '✦' },
  { left: '74%', size: 15, dur: '12s', delay: '-8.5s', drift: '24px', color: '#0ea5e9', glyph: '❄' },
  { left: '85%', size: 11, dur: '11s', delay: '-3s', drift: '-22px', color: '#f59e0b', glyph: '✦' },
  { left: '93%', size: 13, dur: '10.2s', delay: '-6.5s', drift: '14px', color: '#38bdf8', glyph: '❅' },
];

function createFlake(width: number, height: number, randomY: boolean): Flake {
  const roll = Math.random();
  const kind: Flake['kind'] =
    roll < 0.22 ? 'crystal' : roll < 0.34 ? 'sparkle' : 'dot';

  const depth = 0.45 + Math.random() * 0.55;
  const r =
    kind === 'crystal'
      ? 4.8 + Math.random() * 4.4
      : kind === 'sparkle'
      ? 2.2 + Math.random() * 2.2
      : 1.8 + depth * 3.0;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -16 - Math.random() * 24,
    r,
    vy: (0.55 + depth * 0.95) * (kind === 'crystal' ? 0.85 : 1),
    vx: (Math.random() - 0.5) * 0.28,
    swayAmp: 0.25 + Math.random() * 0.65,
    swayFreq: 0.008 + Math.random() * 0.012,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.02,
    alpha: kind === 'sparkle' ? 0.65 + Math.random() * 0.3 : 0.55 + depth * 0.35,
    kind,
    tint: SPARKLE_TINTS[Math.floor(Math.random() * SPARKLE_TINTS.length)],
  };
}

function drawCrystal(ctx: CanvasRenderingContext2D, flake: Flake) {
  ctx.save();
  ctx.translate(flake.x, flake.y);
  ctx.rotate(flake.rot);
  ctx.strokeStyle = `rgba(2, 132, 199, ${Math.min(0.88, flake.alpha * 0.85)})`;
  ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, flake.alpha + 0.15)})`;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';

  const r = flake.r;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(-r * 0.28, -r * 0.8);
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(r * 0.28, -r * 0.8);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Full-viewport winter snowfall & festive bokeh overlay.
 * Combines a DPR-aware canvas with hardware-composited CSS flakes so every mobile
 * device and in-app WebView displays smooth snowfall over light and dark surfaces.
 */
export function WinterSnowfall() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
    let height = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let flakes: Flake[] = [];
    let tick = 0;

    const computeCount = (w: number) => {
      if (w < 640) return 38;
      if (w < 1024) return 48;
      return 64;
    };

    const resize = () => {
      width = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
      height = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
      if (width <= 0 || height <= 0) return;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = computeCount(width);
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => createFlake(width, height, true));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          flakes.push(createFlake(width, height, true));
        }
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }
    };

    const render = () => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      if (width <= 0 || height <= 0) {
        resize();
      }

      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy;
        f.x += f.vx + Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp;
        f.rot += f.rotSpeed;

        if (f.y > height + 18) {
          flakes[i] = createFlake(width, height, false);
          continue;
        }
        if (f.x > width + 18) f.x = -14;
        if (f.x < -18) f.x = width + 14;

        if (f.kind === 'crystal') {
          drawCrystal(ctx, f);
        } else if (f.kind === 'sparkle') {
          const pulse = 0.45 + 0.55 * Math.sin(tick * 0.055 + f.phase);
          const a = f.alpha * pulse;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * (0.9 + pulse * 0.28), 0, Math.PI * 2);
          ctx.fillStyle = `${f.tint}${a.toFixed(2)})`;
          ctx.fill();
        } else {
          // Icy sky-blue halo + bright white center so snowflakes stay visible on white cards
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 1.1, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(56, 189, 248, ${(f.alpha * 0.46).toFixed(2)})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.96, f.alpha + 0.14).toFixed(2)})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    const ensureRunning = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      resize();
      if (!rafId) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    resize();
    ensureRunning();
    const mountTimer = window.setTimeout(resize, 180);

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('orientationchange', resize, { passive: true });
    window.addEventListener('pageshow', ensureRunning);
    document.addEventListener('visibilitychange', ensureRunning);

    return () => {
      window.clearTimeout(mountTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.removeEventListener('pageshow', ensureRunning);
      document.removeEventListener('visibilitychange', ensureRunning);
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[45] overflow-hidden select-none"
      >
        {CSS_FLAKES.map((flake, idx) => (
          <span
            key={idx}
            className="css-snow-flake"
            style={
              {
                left: flake.left,
                fontSize: `${flake.size}px`,
                color: flake.color,
                textShadow: '0 0 6px rgba(14, 165, 233, 0.35)',
                '--snow-dur': flake.dur,
                '--snow-delay': flake.delay,
                '--snow-drift': flake.drift,
              } as React.CSSProperties
            }
          >
            {flake.glyph}
          </span>
        ))}
      </div>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[45] h-full w-full"
      />
    </>
  );
}

const GARLAND_BULBS = [
  { x: 18, y: 10, color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.85)', cls: 'animate-festive-a' },
  { x: 54, y: 13, color: '#f43f5e', glow: 'rgba(244, 63, 94, 0.8)', cls: 'animate-festive-b' },
  { x: 92, y: 10, color: '#10b981', glow: 'rgba(16, 185, 129, 0.85)', cls: 'animate-festive-c' },
  { x: 132, y: 13, color: '#0ea5e9', glow: 'rgba(14, 165, 233, 0.85)', cls: 'animate-festive-a' },
  { x: 170, y: 10, color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.85)', cls: 'animate-festive-b' },
  { x: 208, y: 13, color: '#f43f5e', glow: 'rgba(244, 63, 94, 0.8)', cls: 'animate-festive-c' },
  { x: 248, y: 10, color: '#10b981', glow: 'rgba(16, 185, 129, 0.85)', cls: 'animate-festive-b' },
  { x: 286, y: 13, color: '#0ea5e9', glow: 'rgba(14, 165, 233, 0.85)', cls: 'animate-festive-a' },
];

/**
 * Twinkling New Year fairy-light garland along the top edge of the header.
 */
export function FestiveGarland() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 overflow-hidden select-none"
    >
      <div className="flex w-full justify-start">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((segment) => (
          <svg
            key={segment}
            viewBox="0 0 300 24"
            preserveAspectRatio="none"
            className="h-5 w-[300px] shrink-0 overflow-visible"
          >
            <path
              d="M0,2 Q37,15 75,3 T150,3 T225,3 T300,2"
              fill="none"
              stroke="rgba(6, 95, 70, 0.45)"
              strokeWidth="1.5"
            />
            {GARLAND_BULBS.map((b, idx) => (
              <g key={idx} className={b.cls} style={{ color: b.color }}>
                <circle cx={b.x} cy={b.y + 4} r="7" fill={b.glow} opacity="0.32" />
                <rect x={b.x - 1.8} y={b.y - 1.5} width="3.6" height="2.6" rx="0.7" fill="#3f3f46" />
                <ellipse
                  cx={b.x}
                  cy={b.y + 4}
                  rx="3.3"
                  ry="4.5"
                  fill={b.color}
                />
                <circle cx={b.x - 0.8} cy={b.y + 2.5} r="0.9" fill="rgba(255,255,255,0.9)" />
              </g>
            ))}
          </svg>
        ))}
      </div>
    </div>
  );
}
