'use client';

import React from 'react';

/*
 * Snowfall is pure CSS: small composited elements that fall over the page.
 * A full-screen <canvas> redrawn every frame was used before, and iOS Safari
 * smeared its pixels into long blue/orange streaks across the header and the
 * catalog (Dec 2026). Small CSS layers do not have that problem.
 */
type FlakeKind = 'crystal' | 'star' | 'dot' | 'sparkle';

interface CssFlake {
  left: string;
  size: number;
  dur: string;
  delay: string;
  drift: string;
  kind: FlakeKind;
  color: string;
  /** Shown on phones too; the rest appear from the sm breakpoint up. */
  mobile: boolean;
}

const FLAKES: CssFlake[] = [
  { left: '4%', size: 13, dur: '10s', delay: '-2s', drift: '18px', kind: 'crystal', color: '#0ea5e9', mobile: true },
  { left: '9%', size: 5, dur: '9s', delay: '-5.5s', drift: '-12px', kind: 'dot', color: '#38bdf8', mobile: true },
  { left: '14%', size: 10, dur: '12.5s', delay: '-6s', drift: '-16px', kind: 'star', color: '#f59e0b', mobile: true },
  { left: '19%', size: 4, dur: '8.5s', delay: '-1.5s', drift: '14px', kind: 'dot', color: '#38bdf8', mobile: false },
  { left: '24%', size: 15, dur: '11.5s', delay: '-4s', drift: '22px', kind: 'crystal', color: '#38bdf8', mobile: true },
  { left: '30%', size: 4, dur: '10.5s', delay: '-8s', drift: '-10px', kind: 'sparkle', color: '#f43f5e', mobile: true },
  { left: '35%', size: 6, dur: '9.8s', delay: '-3.2s', drift: '16px', kind: 'dot', color: '#38bdf8', mobile: true },
  { left: '40%', size: 11, dur: '9.5s', delay: '-7s', drift: '-20px', kind: 'star', color: '#10b981', mobile: false },
  { left: '46%', size: 5, dur: '11s', delay: '-9.5s', drift: '12px', kind: 'dot', color: '#38bdf8', mobile: true },
  { left: '51%', size: 14, dur: '13s', delay: '-1s', drift: '16px', kind: 'crystal', color: '#0284c7', mobile: true },
  { left: '57%', size: 4, dur: '8.8s', delay: '-4.4s', drift: '-14px', kind: 'sparkle', color: '#f59e0b', mobile: false },
  { left: '62%', size: 10, dur: '10.5s', delay: '-5s', drift: '-18px', kind: 'star', color: '#f43f5e', mobile: true },
  { left: '67%', size: 5, dur: '9.2s', delay: '-7.7s', drift: '10px', kind: 'dot', color: '#38bdf8', mobile: true },
  { left: '72%', size: 15, dur: '12s', delay: '-8.5s', drift: '24px', kind: 'crystal', color: '#0ea5e9', mobile: false },
  { left: '77%', size: 4, dur: '10.8s', delay: '-2.6s', drift: '-12px', kind: 'sparkle', color: '#10b981', mobile: true },
  { left: '82%', size: 6, dur: '9.6s', delay: '-6.8s', drift: '14px', kind: 'dot', color: '#38bdf8', mobile: true },
  { left: '86%', size: 11, dur: '11s', delay: '-3s', drift: '-22px', kind: 'star', color: '#f59e0b', mobile: true },
  { left: '91%', size: 4, dur: '8.6s', delay: '-9s', drift: '-10px', kind: 'dot', color: '#38bdf8', mobile: false },
  { left: '95%', size: 13, dur: '10.2s', delay: '-6.5s', drift: '14px', kind: 'crystal', color: '#38bdf8', mobile: true },
];

const GLYPHS: Record<'crystal' | 'star', string> = { crystal: '❄', star: '✦' };

function flakeStyle(flake: CssFlake): React.CSSProperties {
  const base = {
    left: flake.left,
    '--snow-dur': flake.dur,
    '--snow-delay': flake.delay,
    '--snow-drift': flake.drift,
  } as React.CSSProperties;

  if (flake.kind === 'crystal' || flake.kind === 'star') {
    return {
      ...base,
      fontSize: `${flake.size}px`,
      lineHeight: 1,
      color: flake.color,
      textShadow: '0 0 6px rgba(14, 165, 233, 0.35)',
    };
  }

  if (flake.kind === 'sparkle') {
    return {
      ...base,
      width: `${flake.size}px`,
      height: `${flake.size}px`,
      borderRadius: '9999px',
      background: flake.color,
      boxShadow: `0 0 6px ${flake.color}`,
    };
  }

  // Snow dot: bright white centre with an icy blue ring so it stays visible on white cards
  return {
    ...base,
    width: `${flake.size}px`,
    height: `${flake.size}px`,
    borderRadius: '9999px',
    background: 'rgba(255, 255, 255, 0.95)',
    boxShadow: '0 0 0 1px rgba(56, 189, 248, 0.45), 0 0 4px rgba(56, 189, 248, 0.4)',
  };
}

/**
 * Full-viewport winter snowfall overlay (decorative, never blocks taps).
 */
export function WinterSnowfall() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden select-none"
    >
      {FLAKES.map((flake, idx) => (
        <span
          key={idx}
          className={`css-snow-flake${flake.mobile ? '' : ' hidden sm:block'}`}
          style={flakeStyle(flake)}
        >
          {flake.kind === 'crystal' || flake.kind === 'star' ? GLYPHS[flake.kind] : null}
        </span>
      ))}
    </div>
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
