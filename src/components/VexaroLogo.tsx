'use client';

import React from 'react';
import Image from 'next/image';

interface VexaroLogoProps {
  variant?: 'header' | 'footer' | 'emblem' | 'full';
  animated?: boolean;
  className?: string;
}

function FestiveSantaHat({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 24"
      className={`pointer-events-none absolute z-10 animate-santa-bob drop-shadow-sm ${className}`}
    >
      <path d="M5 17 C7 6, 17 2, 26 7 C22 10, 20 13, 21 17 Z" fill="#e11d48" stroke="#be123c" strokeWidth="0.7" />
      <circle cx="26.5" cy="7.5" r="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.8" />
      <rect x="3" y="15.5" width="20" height="4.5" rx="2.25" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.8" />
    </svg>
  );
}

export function VexaroLogo({
  variant = 'header',
  animated = true,
  className = '',
}: VexaroLogoProps) {
  if (variant === 'emblem') {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        {/* Ambient neon radial backlight */}
        {animated && (
          <div className="absolute -inset-2 rounded-full bg-lime-400/20 blur-md pointer-events-none animate-pulse" />
        )}
        <div
          className={`relative transition-transform duration-300 ${
            animated ? 'animate-vexaro-glow group-hover:scale-110' : ''
          }`}
        >
          <Image
            src="/images/vexaro-emblem.png"
            alt="VEXARO Emblem"
            width={40}
            height={40}
            className="h-10 w-10 object-contain drop-shadow-[0_0_8px_rgba(163,230,53,0.5)]"
          />
        </div>
      </div>
    );
  }

  if (variant === 'full') {
    return (
      <div className={`relative flex flex-col items-center ${className}`}>
        {animated && (
          <div className="absolute inset-0 bg-lime-400/10 blur-xl pointer-events-none rounded-2xl animate-pulse" />
        )}
        <div
          className={`relative overflow-hidden transition-all duration-300 ${
            animated ? 'animate-vexaro-glow group-hover:scale-105' : ''
          }`}
        >
          <Image
            src="/images/vexaro-full.png"
            alt="VEXARO Logo"
            width={240}
            height={80}
            className="h-20 w-auto object-contain drop-shadow-[0_0_12px_rgba(163,230,53,0.4)]"
          />
          {animated && (
            <div className="pointer-events-none absolute inset-0 -translate-x-full animate-vexaro-shimmer bg-gradient-to-r from-transparent via-white/15 to-transparent" />
          )}
        </div>
      </div>
    );
  }

  if (variant === 'footer') {
    return (
      <div className={`group relative inline-flex items-center gap-3 ${className}`}>
        {/* Animated emblem with festive Santa hat */}
        <div className="relative">
          <div className="absolute -inset-1 rounded-full bg-sky-300/20 blur-sm opacity-75 group-hover:opacity-100 transition-opacity" />
          <FestiveSantaHat className="-top-3 -left-2 h-5 w-6" />
          <Image
            src="/images/vexaro-emblem.png"
            alt="VEXARO"
            width={36}
            height={36}
            className="relative h-9 w-9 object-contain drop-shadow-[0_0_8px_rgba(163,230,53,0.4)] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
          />
        </div>

        {/* Brand wordmark */}
        <div className="flex flex-col">
          <span className="text-lg font-black tracking-widest text-foreground transition-colors group-hover:text-lime-400">
            VEXARO
          </span>
          <span className="text-[9px] tracking-widest text-muted uppercase -mt-0.5 font-medium">
            Sneakers for your story
          </span>
        </div>
      </div>
    );
  }

  // Default: 'header' variant
  return (
    <div className={`group relative inline-flex items-center gap-2 sm:gap-2.5 py-1 ${className}`}>
      {/* Dynamic frosty-neon aura behind emblem + festive Santa hat */}
      <div className="relative flex items-center justify-center shrink-0">
        {animated && (
          <div className="absolute -inset-1 rounded-full bg-sky-300/25 blur-sm opacity-70 transition-all duration-500 group-hover:opacity-100 group-hover:scale-125" />
        )}

        {/* Santa hat accent perched on emblem */}
        <FestiveSantaHat className="-top-2.5 -left-1.5 sm:-top-3 sm:-left-2 h-4 w-5 sm:h-5 sm:w-6" />

        {/* Orbit Emblem with breathing glow and hover rotation */}
        <div
          className={`relative transition-all duration-300 ${
            animated ? 'animate-vexaro-glow group-hover:scale-110 group-hover:-rotate-3' : ''
          }`}
        >
          <Image
            src="/images/vexaro-emblem.png"
            alt="VEXARO"
            width={40}
            height={40}
            priority
            className="h-7 w-7 sm:h-9 sm:w-9 md:h-10 md:w-10 object-contain drop-shadow-[0_0_8px_rgba(163,230,53,0.55)]"
          />
        </div>
      </div>

      {/* Brand text & tagline with shimmer effect */}
      <div className="relative flex flex-col justify-center overflow-hidden min-w-0">
        <div className="relative flex items-center">
          <span className="text-[15px] sm:text-xl md:text-2xl font-black tracking-[0.12em] sm:tracking-[0.18em] text-foreground transition-all duration-300 group-hover:text-lime-400 whitespace-nowrap">
            VEXARO
          </span>
        </div>

        <span className="hidden sm:inline-block text-[8.5px] sm:text-[9.5px] font-semibold tracking-[0.22em] text-muted uppercase transition-colors group-hover:text-foreground/90 whitespace-nowrap">
          Sneakers for your story
        </span>

        {/* Shimmer sweep effect */}
        {animated && (
          <div className="pointer-events-none absolute inset-0 -translate-x-full animate-vexaro-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        )}
      </div>
    </div>
  );
}
