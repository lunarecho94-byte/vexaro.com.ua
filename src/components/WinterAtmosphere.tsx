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
  'rgba(251, 191, 36, ', // warm New Year gold
  'rgba(52, 211, 153, ', // emerald VEXARO accent
  'rgba(56, 189, 248, ', // frosty ice blue
];

function createFlake(width: number, height: number, randomY: boolean): Flake {
  const roll = Math.random();
  const kind: Flake['kind'] =
    roll < 0.14 ? 'crystal' : roll < 0.24 ? 'sparkle' : 'dot';

  const depth = 0.4 + Math.random() * 0.6;
  const r =
    kind === 'crystal'
      ? 4.2 + Math.random() * 4.0
      : kind === 'sparkle'
      ? 2.0 + Math.random() * 2.2
      : 1.5 + depth * 2.8;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -16 - Math.random() * 24,
    r,
    vy: (0.45 + depth * 0.95) * (kind === 'crystal' ? 0.85 : 1),
    vx: (Math.random() - 0.5) * 0.25,
    swayAmp: 0.25 + Math.random() * 0.65,
    swayFreq: 0.008 + Math.random() * 0.012,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.018,
    alpha: kind === 'sparkle' ? 0.55 + Math.random() * 0.35 : 0.45 + depth * 0.4,
    kind,
    tint: SPARKLE_TINTS[Math.floor(Math.random() * SPARKLE_TINTS.length)],
  };
}

function drawCrystal(ctx: CanvasRenderingContext2D, flake: Flake) {
  ctx.save();
  ctx.translate(flake.x, flake.y);
  ctx.rotate(flake.rot);
  ctx.strokeStyle = `rgba(14, 165, 233, ${flake.alpha * 0.62})`;
  ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, flake.alpha + 0.15)})`;
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';

  const r = flake.r;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.stroke();

    // Small crystalline branches
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(-r * 0.26, -r * 0.8);
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(r * 0.26, -r * 0.8);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Full-viewport winter snowfall & festive bokeh canvas overlay.
 * Automatically pauses when tab is hidden and disables animation under prefers-reduced-motion.
 */
export function WinterSnowfall() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let flakes: Flake[] = [];
    let tick = 0;
    let isPaused = document.hidden || motionQuery.matches;

    const computeCount = (w: number) => {
      if (w < 640) return 30;
      if (w < 1024) return 44;
      return 62;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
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
      if (isPaused) {
        rafId = 0;
        return;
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
          const pulse = 0.45 + 0.55 * Math.sin(tick * 0.05 + f.phase);
          const a = f.alpha * pulse;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * (0.9 + pulse * 0.25), 0, Math.PI * 2);
          ctx.fillStyle = `${f.tint}${a.toFixed(2)})`;
          ctx.fill();
        } else {
          // Frosted circle with subtle sky-blue halo so flakes remain crisp on light backgrounds
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 0.9, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(125, 211, 252, ${(f.alpha * 0.32).toFixed(2)})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, f.alpha + 0.1).toFixed(2)})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    const startIfReady = () => {
      isPaused = document.hidden || motionQuery.matches;
      if (isPaused) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        ctx.clearRect(0, 0, width, height);
        return;
      }
      if (!rafId) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    resize();
    startIfReady();

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', startIfReady);
    motionQuery.addEventListener('change', startIfReady);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', startIfReady);
      motionQuery.removeEventListener('change', startIfReady);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[35] h-full w-full"
    />
  );
}

const GARLAND_BULBS = [
  { x: 18, y: 9, color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.75)', cls: 'animate-festive-a' },
  { x: 54, y: 12, color: '#f43f5e', glow: 'rgba(244, 63, 94, 0.7)', cls: 'animate-festive-b' },
  { x: 92, y: 9, color: '#10b981', glow: 'rgba(16, 185, 129, 0.75)', cls: 'animate-festive-c' },
  { x: 132, y: 12, color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.75)', cls: 'animate-festive-a' },
  { x: 170, y: 9, color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.75)', cls: 'animate-festive-b' },
  { x: 208, y: 12, color: '#f43f5e', glow: 'rgba(244, 63, 94, 0.7)', cls: 'animate-festive-c' },
  { x: 248, y: 9, color: '#10b981', glow: 'rgba(16, 185, 129, 0.75)', cls: 'animate-festive-b' },
  { x: 286, y: 12, color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.75)', cls: 'animate-festive-a' },
];

/**
 * Delicate twinkling New Year fairy-light garland positioned along the top edge of the header.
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
            viewBox="0 0 300 22"
            preserveAspectRatio="none"
            className="h-5 w-[300px] shrink-0 overflow-visible"
          >
            <path
              d="M0,2 Q37,14 75,3 T150,3 T225,3 T300,2"
              fill="none"
              stroke="rgba(113, 113, 122, 0.35)"
              strokeWidth="1.2"
            />
            {GARLAND_BULBS.map((b, idx) => (
              <g key={idx} className={b.cls}>
                <circle cx={b.x} cy={b.y + 3.5} r="5.5" fill={b.glow} opacity="0.28" />
                <rect x={b.x - 1.5} y={b.y - 1.5} width="3" height="2.4" rx="0.6" fill="#52525b" />
                <ellipse
                  cx={b.x}
                  cy={b.y + 3.5}
                  rx="2.6"
                  ry="3.6"
                  fill={b.color}
                />
                <circle cx={b.x - 0.7} cy={b.y + 2.3} r="0.8" fill="rgba(255,255,255,0.85)" />
              </g>
            ))}
          </svg>
        ))}
      </div>
    </div>
  );
}
