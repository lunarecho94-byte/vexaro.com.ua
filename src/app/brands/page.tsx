import { Metadata } from 'next';
import Link from 'next/link';
import { getCatalogMeta, getAllProducts } from '@/lib/products';
import { SITE_URL } from '@/lib/config';
import { breadcrumbJsonLd, formatUah, jsonLdString, modelsWord } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Бренди кросівок і взуття — Nike, New Balance, Adidas, Asics та інші',
  description:
    'Усі бренди кросівок і взуття в каталозі VEXARO з цінами та кількістю моделей у наявності. Доставка Новою Поштою 1–2 дні, оплата після примірки.',
  alternates: { canonical: `${SITE_URL}/brands` },
};

export default async function BrandsPage() {
  const meta = await getCatalogMeta();
  const all = await getAllProducts();
  const brands = meta.brands
    .filter((b) => b.slug !== 'other')
    .map((b) => {
      const prods = all.filter((p) => p.brandSlug === b.slug && p.inStock);
      const prices = prods.map((p) => p.price).filter((n) => n > 0);
      return { ...b, count: prods.length, minPrice: prices.length ? Math.min(...prices) : 0 };
    })
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);

  const breadcrumbs = breadcrumbJsonLd([
    { name: 'Головна', path: '/' },
    { name: 'Бренди', path: '/brands' },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-2xl">Бренди</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        {brands.length} брендів кросівок і взуття в наявності. Оберіть бренд, щоб побачити всі моделі, ціни та розміри.
      </p>
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {brands.map((b) => (
          <li key={b.slug}>
            <Link
              href={`/brand/${b.slug}`}
              className="block rounded-xl border border-border bg-surface p-4 hover:border-primary transition-colors"
            >
              <span className="block text-sm font-black text-foreground">{b.name}</span>
              <span className="mt-1 block text-xs text-muted">
                {b.count} {modelsWord(b.count)} · від {formatUah(b.minPrice)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
