import { Metadata } from 'next';
import Link from 'next/link';
import { SITE_URL } from '@/lib/config';
import { FaqSection } from '@/components/seo/FaqSection';
import { STORE, GENERAL_FAQ, breadcrumbJsonLd, jsonLdString } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Доставка, оплата, обмін і повернення',
  description:
    'Як працює VEXARO: доставка Новою Поштою по Україні 1–2 дні, оплата при отриманні без передоплати після примірки, 14 днів на обмін або повернення. Контакти та графік.',
  alternates: { canonical: `${SITE_URL}/dostavka-i-oplata` },
};

export default function DeliveryPage() {
  const breadcrumbs = breadcrumbJsonLd([
    { name: 'Головна', path: '/' },
    { name: 'Доставка й оплата', path: '/dostavka-i-oplata' },
  ]);

  const sections: { id: string; title: string; text: string }[] = [
    { id: 'about', title: 'Про магазин', text: STORE.about },
    { id: 'delivery', title: 'Доставка', text: STORE.delivery },
    { id: 'payment', title: 'Оплата', text: STORE.payment },
    { id: 'returns', title: 'Обмін і повернення', text: STORE.returns },
    { id: 'sizes', title: 'Як підібрати розмір', text: STORE.sizing },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-2xl">
        Доставка, оплата та повернення
      </h1>

      <div className="mt-6 space-y-6">
        {sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`}>
            <h2 id={`${s.id}-title`} className="text-sm font-bold uppercase tracking-wider text-foreground">
              {s.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
          </section>
        ))}

        <section id="contacts" aria-labelledby="contacts-title">
          <h2 id="contacts-title" className="text-sm font-bold uppercase tracking-wider text-foreground">
            Контакти
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            <li>
              Viber і Telegram:{' '}
              <a href={STORE.telegramChat} className="underline hover:text-foreground">
                {STORE.phoneDisplay}
              </a>
            </li>
            <li>
              Пошта:{' '}
              <a href={`mailto:${STORE.email}`} className="underline hover:text-foreground">
                {STORE.email}
              </a>
            </li>
            <li>
              Telegram-канал з новинками:{' '}
              <a href={STORE.telegramChannel} className="underline hover:text-foreground">
                @vexaro_ua
              </a>
            </li>
            <li>Графік: {STORE.hours}</li>
          </ul>
        </section>
      </div>

      <FaqSection items={GENERAL_FAQ} />

      <p className="mt-8 text-sm">
        <Link href="/" className="font-semibold text-primary hover:underline">
          Перейти до каталогу →
        </Link>
      </p>
    </div>
  );
}
