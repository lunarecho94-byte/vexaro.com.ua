import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getProductBySlug, getProducts, getCatalogMeta } from '@/lib/products';
import { ProductCard } from '@/components/ProductCard';
import {
  productTitle,
  productDescription,
  productSummary,
  cleanMaterial,
  RETURN_POLICY,
  ORG_ID,
  jsonLdString,
  breadcrumbJsonLd,
} from '@/lib/seo';
import { ProductBreadcrumbs } from '@/components/ProductBreadcrumbs';
import { ProductDetailView } from '@/components/ProductDetailView';
import { SITE_URL, SITE_NAME } from '@/lib/config';

interface ProductPageProps {
  params: {
    slug: string;
  };
}

export const dynamicParams = true;
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateStaticParams() {
  const { getProducts } = await import('@/lib/products');
  const res = await getProducts({ limit: 50 });
  return res.items.map((p) => ({
    slug: p.slug,
  }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const product = await getProductBySlug(params.slug);

  if (!product) {
    return {
      title: 'Товар не знайдено',
    };
  }

  const primaryImage = product.images[0] || `${SITE_URL}/og-default.jpg`;

  const title = productTitle(product);
  const description = productDescription(product);

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/product/${product.slug}`,
    },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: `${SITE_URL}/product/${product.slug}`,
      siteName: SITE_NAME,
      locale: 'uk_UA',
      type: 'website',
      images: [
        {
          url: primaryImage,
          width: 800,
          height: 800,
          alt: product.name,
        },
      ],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const product = await getProductBySlug(params.slug);

  if (!product) {
    notFound();
  }

  const productUrl = `${SITE_URL}/product/${product.slug}`;
  const audienceGender =
    product.gender === 'men' ? 'male' : product.gender === 'women' ? 'female' : 'unisex';
  const color = product.activeVariation?.color;

  // Schema.org: Product with Offer and BreadcrumbList
  const schemaProduct = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${productUrl}#product`,
    name: product.name,
    url: productUrl,
    image: product.images,
    description: productSummary(product),
    sku: product.sku,
    category: 'Взуття',
    material: cleanMaterial(product.material) || undefined,
    ...(color ? { color } : {}),
    ...(product.sizes.length > 0 ? { size: product.sizes.join(', ') } : {}),
    audience: {
      '@type': 'PeopleAudience',
      suggestedGender: audienceGender,
    },
    brand: {
      '@type': 'Brand',
      name: product.brand,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'UAH',
      price: product.price,
      priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
      itemCondition: 'https://schema.org/NewCondition',
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      hasMerchantReturnPolicy: RETURN_POLICY,
      seller: {
        '@type': 'Organization',
        '@id': ORG_ID,
        name: SITE_NAME,
      },
    },
  };

  const meta = await getCatalogMeta();
  const brandEntry = meta.brands.find((b) => b.slug === product.brandSlug && b.slug !== 'other');
  const brandPath = brandEntry ? `/brand/${brandEntry.slug}` : null;

  const schemaBreadcrumbs = breadcrumbJsonLd([
    { name: 'Головна', path: '/' },
    { name: product.category, path: `/category/${product.categorySlug}` },
    ...(brandPath ? [{ name: product.brand, path: brandPath }] : []),
    { name: product.name, path: `/product/${product.slug}` },
  ]);

  // Related models: same brand first (same gender preferred), for people and for crawlers
  const sameBrand = (await getProducts({ brand: product.brandSlug, limit: 100, sort: 'popular' })).items.filter(
    (p) => p.id !== product.id && p.inStock
  );
  const related = [
    ...sameBrand.filter((p) => p.gender === product.gender),
    ...sameBrand.filter((p) => p.gender !== product.gender),
  ].slice(0, 8);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 pb-2 sm:pb-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(schemaProduct) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(schemaBreadcrumbs) }}
      />

      {/* Breadcrumb Navigation & Back Button */}
      <ProductBreadcrumbs
        category={product.category}
        categorySlug={product.categorySlug}
        productName={product.name}
        brandName={product.brand}
        brandHref={brandPath}
      />

      {/* Main Product Layout with Reactive Color Variations */}
      <ProductDetailView product={product} />

      {/* Plain-text summary: helps shoppers, search engines and AI answers */}
      <section className="mt-8 border-t border-border pt-6" aria-labelledby="about-model">
        <h2 id="about-model" className="text-xs font-bold uppercase tracking-wider text-muted mb-3">
          Про модель
        </h2>
        <p className="text-sm leading-relaxed text-foreground/90 max-w-3xl">{productSummary(product)}</p>
        <p className="mt-2 text-xs text-muted">
          Детальніше про умови —{' '}
          <Link href="/dostavka-i-oplata" className="underline hover:text-foreground">
            доставка, оплата та повернення
          </Link>
          {brandPath && (
            <>
              {' · '}
              <Link href={brandPath} className="underline hover:text-foreground">
                усі моделі {product.brand}
              </Link>
            </>
          )}
        </p>
      </section>

      {related.length > 0 && (
        <section className="mt-10" aria-labelledby="related-models">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 id="related-models" className="text-base font-black uppercase tracking-tight text-foreground sm:text-lg">
              Інші моделі {product.brand}
            </h2>
            {brandPath && (
              <Link href={brandPath} className="text-xs font-semibold text-primary hover:underline whitespace-nowrap">
                Усі {brandEntry!.count} →
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
