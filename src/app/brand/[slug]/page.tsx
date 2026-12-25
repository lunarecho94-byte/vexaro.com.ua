import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getProducts, getCatalogMeta, getAllProducts } from '@/lib/products';
import { ProductCard } from '@/components/ProductCard';
import { Pagination } from '@/components/Pagination';
import { FaqSection } from '@/components/seo/FaqSection';
import { LinkCloud } from '@/components/seo/LinkCloud';
import { SITE_URL } from '@/lib/config';
import {
  statsFor,
  brandFaq,
  formatUah,
  modelsWord,
  breadcrumbJsonLd,
  itemListJsonLd,
  jsonLdString,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface BrandPageProps {
  params: { slug: string };
  searchParams: { page?: string };
}

async function loadBrand(slug: string) {
  const meta = await getCatalogMeta();
  const brand = meta.brands.find((b) => b.slug === slug);
  if (!brand) return null;
  const all = await getAllProducts();
  const products = all.filter((p) => p.brandSlug === slug && p.inStock);
  if (products.length === 0) return null;
  return { meta, brand, products, stats: statsFor(products, brand.name) };
}

export async function generateMetadata({ params, searchParams }: BrandPageProps): Promise<Metadata> {
  const data = await loadBrand(params.slug);
  if (!data) return { title: 'Бренд не знайдено' };
  const { brand, stats } = data;
  const pageNum = Number(searchParams.page) || 1;
  const isOther = brand.slug === 'other';

  let title = isOther
    ? 'Кросівки інших брендів — купити в Україні'
    : `Кросівки ${brand.name} — купити в Україні, ціни від ${formatUah(stats.minPrice)}`;
  if (pageNum > 1) title += ` — сторінка ${pageNum}`;

  const description = `${stats.count} ${modelsWord(stats.count)} ${isOther ? 'різних брендів' : brand.name} у наявності: ціни від ${formatUah(stats.minPrice)} до ${formatUah(stats.maxPrice)}${stats.sizes ? `, розміри ${stats.sizes}` : ''}. Доставка Новою Поштою 1–2 дні, оплата після примірки.`;

  const canonical = `${SITE_URL}/brand/${brand.slug}${pageNum > 1 ? `?page=${pageNum}` : ''}`;

  return {
    title,
    description,
    alternates: { canonical },
    ...(isOther ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      locale: 'uk_UA',
      images: data.products[0]?.images[0] ? [{ url: data.products[0].images[0], alt: brand.name }] : undefined,
    },
  };
}

export default async function BrandPage({ params, searchParams }: BrandPageProps) {
  const data = await loadBrand(params.slug);
  if (!data) notFound();
  const { meta, brand, stats } = data;
  const pageNum = Number(searchParams.page) || 1;

  const catalog = await getProducts({ brand: brand.slug, page: pageNum, limit: 24, sort: 'popular' });

  const breadcrumbs = breadcrumbJsonLd([
    { name: 'Головна', path: '/' },
    { name: 'Бренди', path: '/brands' },
    { name: brand.name, path: `/brand/${brand.slug}` },
  ]);

  const genderParts: string[] = [];
  if (stats.men) genderParts.push(`${stats.men} чоловічих`);
  if (stats.women) genderParts.push(`${stats.women} жіночих`);
  const unisex = stats.count - stats.men - stats.women;
  if (unisex > 0) genderParts.push(`${unisex} унісекс`);

  const otherBrands = meta.brands
    .filter((b) => b.slug !== brand.slug && b.slug !== 'other' && b.count > 0)
    .slice(0, 16)
    .map((b) => ({ href: `/brand/${b.slug}`, label: b.name, count: b.count }));

  const modelLinks = stats.topModels.map((m) => ({
    href: `/?search=${encodeURIComponent(`${brand.name} ${m}`)}`,
    label: `${brand.name} ${m}`,
  }));

  const isOther = brand.slug === 'other';
  const h1 = isOther ? 'Кросівки інших брендів' : `Кросівки та взуття ${brand.name}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(itemListJsonLd(catalog.items, h1)) }}
      />

      <nav className="mb-4 flex items-center gap-1.5 text-xs text-muted" aria-label="Навігація">
        <Link href="/" className="hover:text-foreground">Головна</Link>
        <span aria-hidden="true">›</span>
        <Link href="/brands" className="hover:text-foreground">Бренди</Link>
        <span aria-hidden="true">›</span>
        <span className="text-foreground font-medium">{brand.name}</span>
      </nav>

      <header className="mb-5">
        <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-2xl">{h1}</h1>
        {pageNum === 1 && (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            У VEXARO зараз {stats.count} {modelsWord(stats.count)} {isOther ? 'різних брендів' : brand.name} у наявності
            {genderParts.length > 0 ? ` (${genderParts.join(', ')})` : ''}, ціни від {formatUah(stats.minPrice)} до{' '}
            {formatUah(stats.maxPrice)}
            {stats.sizes ? `, розміри ${stats.sizes}` : ''}
            {stats.winter > 0 ? `, з них ${stats.winter} зимових` : ''}. Доставка Новою Поштою по Україні 1–2 дні,
            оплата при отриманні після примірки, 14 днів на обмін або повернення.
          </p>
        )}
        <p className="mt-2 text-xs">
          <Link href={`/?brand=${brand.slug}`} className="font-semibold text-primary hover:underline">
            Підібрати за розміром, ціною та сезоном →
          </Link>
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {catalog.items.map((product, idx) => (
          <ProductCard key={product.id} product={product} priority={idx < 2} />
        ))}
      </div>

      <Suspense fallback={null}>
        <Pagination currentPage={catalog.page} totalPages={catalog.totalPages} />
      </Suspense>

      {pageNum === 1 && (
        <>
          {!isOther && modelLinks.length > 0 && <LinkCloud title={`Популярні моделі ${brand.name}`} links={modelLinks} />}
          {!isOther && <FaqSection items={brandFaq(brand.name, stats)} title={`Питання про ${brand.name}`} />}
          <LinkCloud title="Інші бренди" links={otherBrands} />
        </>
      )}
    </div>
  );
}
