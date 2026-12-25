import { MetadataRoute } from 'next';
import { getCatalogMeta, getAllProducts } from '@/lib/products';
import { SITE_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = (await getAllProducts()).filter((p) => p.inStock);
  const meta = await getCatalogMeta();
  const baseUrl = SITE_URL;
  const now = new Date();

  const productUrls: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${baseUrl}/product/${p.slug}`,
    lastModified: p.addedAt ? new Date(p.addedAt * 1000) : now,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  const categorySlugs = new Set(['shoes', ...meta.categories.map((c) => c.slug)]);
  const categoryUrls: MetadataRoute.Sitemap = Array.from(categorySlugs).map((slug) => ({
    url: `${baseUrl}/category/${slug}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.9,
  }));

  const brandSlugs = new Set(products.map((p) => p.brandSlug));
  const brandUrls: MetadataRoute.Sitemap = meta.brands
    .filter((b) => b.slug !== 'other' && brandSlugs.has(b.slug))
    .map((b) => ({
      url: `${baseUrl}/brand/${b.slug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
    }));

  return [
    { url: baseUrl, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/brands`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/dostavka-i-oplata`, changeFrequency: 'monthly', priority: 0.5 },
    ...categoryUrls,
    ...brandUrls,
    ...productUrls,
  ];
}
