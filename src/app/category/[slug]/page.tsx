import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getProducts, getCatalogMeta, getAllProducts, matchesCategory } from '@/lib/products';
import { FaqSection } from '@/components/seo/FaqSection';
import { LinkCloud } from '@/components/seo/LinkCloud';
import {
  statsFor,
  formatUah,
  modelsWord,
  GENERAL_FAQ,
  itemListJsonLd,
  jsonLdString,
  FaqItem,
} from '@/lib/seo';

const CATEGORY_SEO: Record<string, { title: string; lead: string }> = {
  shoes: { title: 'Кросівки та взуття', lead: 'Увесь каталог кросівок і взуття VEXARO' },
  men: { title: 'Чоловіче взуття та кросівки', lead: 'Чоловічі кросівки та взуття' },
  women: { title: 'Жіноче взуття та кросівки', lead: 'Жіночі кросівки та взуття' },
  sneakers: { title: 'Кросівки', lead: 'Кросівки для міста, спорту та щодня' },
  winter: { title: 'Зимове взуття та утеплені кросівки', lead: 'Зимові та утеплені моделі' },
  kedy: { title: 'Кеди', lead: 'Кеди та класичні низькі моделі' },
};
import { ProductCard } from '@/components/ProductCard';
import { CatalogFilters } from '@/components/CatalogFilters';
import { Pagination } from '@/components/Pagination';
import { EmptyState } from '@/components/EmptyState';
import { SITE_URL } from '@/lib/config';

interface CategoryPageProps {
  params: {
    slug: string;
  };
  searchParams: {
    page?: string;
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

export const dynamicParams = true;
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateStaticParams() {
  const { getCatalogMeta } = await import('@/lib/products');
  const meta = await getCatalogMeta();
  const slugs = new Set(['shoes', ...meta.categories.map((c) => c.slug)]);
  return Array.from(slugs).map((slug) => ({
    slug,
  }));
}

export async function generateMetadata({ params, searchParams }: CategoryPageProps): Promise<Metadata> {
  const meta = await getCatalogMeta();
  const category =
    meta.categories.find((c) => c.slug === params.slug) ||
    (params.slug === 'shoes' || params.slug === 'all'
      ? { name: 'Взуття', slug: 'shoes', count: meta.total }
      : null);

  if (!category) {
    return { title: 'Категорія не знайдена' };
  }

  const catName = category ? category.name : 'Каталог';
  const pageNum = Number(searchParams.page) || 1;

  const seoCopy = CATEGORY_SEO[params.slug];
  const all = await getAllProducts();
  const catStats = statsFor(all.filter((p) => p.inStock && matchesCategory(p, params.slug)));
  let title = `${seoCopy ? seoCopy.title : catName} — купити в Україні, ціни від ${formatUah(catStats.minPrice)}`;
  let description = `${catStats.count} ${modelsWord(catStats.count)} у наявності: ${catName.toLowerCase()} від ${formatUah(catStats.minPrice)} до ${formatUah(catStats.maxPrice)}. Доставка Новою Поштою 1–2 дні по Україні, оплата після примірки (накладений платіж).`;

  if (searchParams.brand && searchParams.brand !== 'all') {
    const brandObj = meta.brands.find((b) => b.slug === searchParams.brand);
    const bName = brandObj ? brandObj.name : searchParams.brand;
    title = `${catName} ${bName} — купити в інтернет-магазині VEXARO`;
    description = `Великий асортимент ${catName.toLowerCase()} бренду ${bName}. Швидка доставка Новою Поштою 1–2 дні по Україні, оплата після примірки (накладений платіж).`;
  }

  if (pageNum > 1) {
    title += ` — Сторінка ${pageNum}`;
  }

  // Canonical points to category URL, or itself with pagination
  let canonicalUrl = `${SITE_URL}/category/${params.slug}`;
  if (pageNum > 1) {
    canonicalUrl = `${SITE_URL}/category/${params.slug}?page=${pageNum}`;
  }

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const meta = await getCatalogMeta();
  const category =
    meta.categories.find((c) => c.slug === params.slug) ||
    (params.slug === 'shoes' || params.slug === 'all'
      ? { name: 'Взуття', slug: 'shoes', count: meta.total }
      : null);

  if (!category) {
    notFound();
  }

  const queryParams = {
    category: params.slug,
    page: Number(searchParams.page) || 1,
    limit: 24,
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

  const catalogResponse = await getProducts(queryParams);

  const hasFilters = Boolean(
    searchParams.brand || searchParams.gender || searchParams.season || searchParams.size ||
      searchParams.minPrice || searchParams.maxPrice || searchParams.search || searchParams.bestseller
  );
  const showSeo = !hasFilters && queryParams.page === 1;
  const seoCopy = CATEGORY_SEO[params.slug];
  const catProducts = (await getAllProducts()).filter((p) => p.inStock && matchesCategory(p, params.slug));
  const catStats = statsFor(catProducts);
  const brandCounts = new Map<string, number>();
  catProducts.forEach((p) => brandCounts.set(p.brandSlug, (brandCounts.get(p.brandSlug) || 0) + 1));
  const brandLinks = meta.brands
    .filter((b) => b.slug !== 'other' && (brandCounts.get(b.slug) || 0) > 0)
    .sort((a, b) => (brandCounts.get(b.slug) || 0) - (brandCounts.get(a.slug) || 0))
    .slice(0, 20)
    .map((b) => ({ href: `/brand/${b.slug}`, label: b.name, count: brandCounts.get(b.slug) }));
  const catLower = (category?.name || 'взуття').toLowerCase();
  const categoryFaq: FaqItem[] = [
    {
      q: `Скільки коштує ${catLower} у VEXARO?`,
      a: `Зараз у наявності ${catStats.count} ${modelsWord(catStats.count)} за ціною від ${formatUah(catStats.minPrice)} до ${formatUah(catStats.maxPrice)}.`,
    },
    ...(catStats.sizes
      ? [{ q: 'Які розміри є в наявності?', a: `У цьому розділі є розміри ${catStats.sizes}; точні розміри кожної моделі показані на її сторінці.` }]
      : []),
    ...GENERAL_FAQ.slice(0, 4),
  ];

  // Breadcrumbs Schema.org
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Головна',
        item: `${SITE_URL}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: category?.name || 'Каталог',
        item: `${SITE_URL}/category/${params.slug}`,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(itemListJsonLd(catalogResponse.items, category?.name)) }}
      />

      {/* Header */}
      <div className="mb-4">
        <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-2xl">
          {category?.name || 'Всі товари'}
        </h1>
        <p className="text-xs text-muted">
          Знайдено {catalogResponse.total.toLocaleString('uk-UA')} позицій
        </p>
        {showSeo && seoCopy && (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            {seoCopy.lead} у наявності: {catStats.count} {modelsWord(catStats.count)}, ціни від{' '}
            {formatUah(catStats.minPrice)} до {formatUah(catStats.maxPrice)}
            {catStats.sizes ? `, розміри ${catStats.sizes}` : ''}. Доставка Новою Поштою по Україні 1–2 дні,
            оплата при отриманні після примірки, 14 днів на обмін або повернення.
          </p>
        )}
      </div>

      <Suspense fallback={<div className="h-12 w-full animate-pulse rounded-lg bg-surface mb-6" />}>
        <CatalogFilters meta={meta} currentSort={queryParams.sort} />
      </Suspense>

      {catalogResponse.items.length === 0 ? (
        <EmptyState
          title="Товарів у цій категорії не знайдено"
          description="Спробуйте змінити фільтри або повернутися до загального каталогу."
          resetHref={`/category/${params.slug}`}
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

          <Suspense fallback={null}>
            <Pagination
              currentPage={catalogResponse.page}
              totalPages={catalogResponse.totalPages}
            />
          </Suspense>
        </>
      )}

      {showSeo && (
        <>
          <LinkCloud title="Бренди в цьому розділі" links={brandLinks} />
          <FaqSection items={categoryFaq} />
        </>
      )}
    </div>
  );
}
