import { TelegramChannelCTA } from '@/components/TelegramChannelCTA';
import { Metadata } from 'next';
import { Suspense } from 'react';
import { getProducts, getCatalogMeta } from '@/lib/products';
import { CatalogQueryParams } from '@/types/product';
import { ProductCard } from '@/components/ProductCard';
import { CatalogFilters } from '@/components/CatalogFilters';
import { Pagination } from '@/components/Pagination';
import { EmptyState } from '@/components/EmptyState';
import { SITE_URL } from '@/lib/config';
import { FaqSection } from '@/components/seo/FaqSection';
import { LinkCloud } from '@/components/seo/LinkCloud';
import { GENERAL_FAQ, STORE, formatUah, jsonLdString } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface PageProps {
  searchParams: {
    page?: string;
    category?: string;
    brand?: string;
    gender?: string;
    season?: string;
    size?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: 'popular' | 'price_asc' | 'price_desc' | 'newest';
    search?: string;
    bestseller?: string;
  };
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const meta = await getCatalogMeta();
  const pageNum = Number(searchParams.page) || 1;
  const category = searchParams.category;
  const brand = searchParams.brand;
  const search = searchParams.search;

  let title: string | { absolute: string } = {
    absolute: 'VEXARO — інтернет-магазин кросівок і взуття з доставкою по Україні',
  };
  let description = 'Великий вибір оригінальних кросівок і взуття з доставкою по Україні за 1–2 дні. Оплата після примірки (накладений платіж).';

  if (category && category !== 'all') {
    const catObj = meta.categories.find((c) => c.slug === category);
    title = `${catObj ? catObj.name : category} — інтернет-магазин VEXARO`;
  } else if (brand && brand !== 'all') {
    const brandObj = meta.brands.find((b) => b.slug === brand);
    title = `Оригінальне взуття ${brandObj ? brandObj.name : brand.toUpperCase()}`;
  } else if (search) {
    title = `Пошук «${search}» — каталог взуття`;
  }

  if (pageNum > 1) {
    title =
      typeof title === 'string'
        ? `${title} — Сторінка ${pageNum}`
        : `Каталог кросівок і взуття — Сторінка ${pageNum}`;
  }

  // Canonical rule:
  // "сторінки з фільтрами вказують на категорію, сторінки пагінації вказують самі на себе"
  let canonicalUrl = `${SITE_URL}/`;
  if (pageNum > 1) {
    canonicalUrl = `${SITE_URL}/?page=${pageNum}`;
  }

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

export default async function CatalogPage({ searchParams }: PageProps) {
  const queryParams: CatalogQueryParams = {
    page: Number(searchParams.page) || 1,
    limit: 24,
    category: searchParams.category,
    brand: searchParams.brand,
    gender: searchParams.gender,
    season: searchParams.season,
    size: searchParams.size,
    minPrice: searchParams.minPrice ? Number(searchParams.minPrice) : undefined,
    maxPrice: searchParams.maxPrice ? Number(searchParams.maxPrice) : undefined,
    sort: searchParams.sort || 'newest',
    search: searchParams.search,
    bestseller: searchParams.bestseller,
  };

  const [catalogResponse, meta] = await Promise.all([
    getProducts(queryParams),
    getCatalogMeta(),
  ]);

  const isPlainHome =
    queryParams.page === 1 &&
    !searchParams.category && !searchParams.brand && !searchParams.gender && !searchParams.season &&
    !searchParams.size && !searchParams.minPrice && !searchParams.maxPrice && !searchParams.search &&
    !searchParams.bestseller;
  const topBrandNames = meta.brands
    .filter((b) => b.slug !== 'other')
    .slice(0, 5)
    .map((b) => b.name)
    .join(', ');

  // Schema.org ItemList for products
  const schemaItemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: catalogResponse.items.slice(0, 10).map((prod, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: prod.name,
      url: `${SITE_URL}/product/${prod.slug}`,
    })),
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(schemaItemList) }}
      />

      {/* Page Title & Count */}
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-2xl">
            Каталог взуття
          </h1>
          <p className="text-xs text-muted">
            Знайдено {catalogResponse.total.toLocaleString('uk-UA')} моделей у наявності
          </p>
        </div>
      </div>

      <TelegramChannelCTA placement="catalog" variant="strip" />

      {/* Interactive Filters (Suspense wrapped) */}
      <Suspense fallback={<div className="h-12 w-full animate-pulse rounded-lg bg-surface mb-6" />}>
        <CatalogFilters meta={meta} currentSort={queryParams.sort} />
      </Suspense>

      {/* Product Grid or Empty State */}
      {catalogResponse.items.length === 0 ? (
        <EmptyState
          title="За вашим запитом нічого не знайдено"
          description="Спробуйте змінити фільтри, вибрати інший бренд або скинути пошуковий запит."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {catalogResponse.items.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={idx < 2}
              />
            ))}
          </div>

          {/* Pagination */}
          <Suspense fallback={null}>
            <Pagination
              currentPage={catalogResponse.page}
              totalPages={catalogResponse.totalPages}
            />
          </Suspense>
        </>
      )}

      {isPlainHome && (
        <section className="mt-12 border-t border-border pt-8" aria-labelledby="about-store">
          <h2 id="about-store" className="text-base font-black uppercase tracking-tight text-foreground sm:text-lg">
            VEXARO — кросівки та взуття з доставкою по Україні
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted">
            {STORE.about} Зараз у каталозі {meta.total.toLocaleString('uk-UA')} моделей {topBrandNames} та інших брендів
            за цінами від {formatUah(meta.minPrice)}. Замовлення без передоплати: ви приміряєте пару у відділенні Нової
            Пошти й оплачуєте тільки якщо все підходить.
          </p>
          <LinkCloud
            title="Розділи"
            links={meta.categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name, count: c.count }))}
          />
          <LinkCloud
            title="Бренди"
            links={[
              ...meta.brands
                .filter((b) => b.slug !== 'other')
                .slice(0, 20)
                .map((b) => ({ href: `/brand/${b.slug}`, label: b.name, count: b.count })),
              { href: '/brands', label: 'Усі бренди →' },
            ]}
          />
          <FaqSection items={GENERAL_FAQ} />
        </section>
      )}
    </div>
  );
}
