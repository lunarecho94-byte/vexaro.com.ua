'use client';

import React from 'react';
import { BellRing, ArrowRight } from 'lucide-react';

export const TELEGRAM_CHANNEL_URL = 'https://t.me/vexaro_ua';
export const TELEGRAM_CHANNEL_HANDLE = '@vexaro_ua';

type Placement = 'catalog' | 'product' | 'thank-you' | 'footer';

function trackClick(placement: Placement) {
  if (typeof window === 'undefined') return;
  const fbq = (window as any).fbq;
  if (typeof fbq === 'function') {
    fbq('trackCustom', 'TelegramChannelClick', { placement });
  }
}

function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.295-.6.295-.002 0-.003 0-.005 0l.213-3.054 5.56-5.022c.24-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194.992.127.828.928z" />
    </svg>
  );
}

/**
 * Invitation to the @vexaro_ua channel, where every new model is posted automatically.
 * - "strip": one compact line (catalog)
 * - "card": a block with description and button (product page, thank-you page)
 */
export function TelegramChannelCTA({
  placement,
  variant = 'card',
}: {
  placement: Placement;
  variant?: 'card' | 'strip';
}) {
  if (variant === 'strip') {
    return (
      <a
        href={TELEGRAM_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackClick(placement)}
        className="group mb-4 flex items-center gap-3 rounded-xl border border-[#229ED9]/30 bg-[#229ED9]/10 px-3 py-2.5 text-xs text-foreground hover:border-[#229ED9]/60 hover:bg-[#229ED9]/15 transition-colors"
      >
        <TelegramIcon className="h-5 w-5 shrink-0 fill-current text-[#229ED9]" />
        <span className="flex-1 leading-snug">
          <strong className="font-bold">Новинки щодня в Telegram.</strong>{' '}
          <span className="text-muted">Нові моделі з фото, розмірами й цінами в каналі {TELEGRAM_CHANNEL_HANDLE}.</span>
        </span>
        <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#229ED9] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white">
          Підписатися
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
        <ArrowRight className="sm:hidden h-4 w-4 shrink-0 text-[#229ED9]" />
      </a>
    );
  }

  return (
    <div className="rounded-xl border border-[#229ED9]/30 bg-[#229ED9]/10 p-4 text-left">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#229ED9]/15">
          <TelegramIcon className="h-6 w-6 fill-current text-[#229ED9]" />
        </div>
        <div className="flex-1">
          <p className="flex items-center gap-1.5 text-sm font-black text-foreground">
            <BellRing className="h-4 w-4 text-[#229ED9]" />
            Новинки першими в Telegram
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Щодня публікуємо нові моделі з фото, розмірами й цінами. Підпишіться на {TELEGRAM_CHANNEL_HANDLE}, щоб не
            пропустити свій розмір.
          </p>
        </div>
      </div>
      <a
        href={TELEGRAM_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackClick(placement)}
        className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#229ED9] text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-[#229ED9]/25 hover:brightness-110 active:scale-[0.99] transition-all"
      >
        <TelegramIcon className="h-4 w-4 fill-current" />
        Підписатися на канал
      </a>
    </div>
  );
}

/** Plain link for the footer contacts list. */
export function TelegramChannelFooterLink() {
  return (
    <a
      href={TELEGRAM_CHANNEL_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackClick('footer')}
      className="flex items-center gap-2 hover:text-[#229ED9] transition-colors"
    >
      <BellRing className="h-3.5 w-3.5 text-[#229ED9]" />
      Канал з новинками: {TELEGRAM_CHANNEL_HANDLE}
    </a>
  );
}
