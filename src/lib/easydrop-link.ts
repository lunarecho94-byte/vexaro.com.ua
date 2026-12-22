import fs from 'fs';
import path from 'path';

/**
 * Link to a product's page in the EasyDrop dropshipper cabinet, for the Telegram order message.
 *
 * EasyDrop opens a product only inside its own supplier + category:
 *   https://easydrop.one/catalog-view/<supplier id>/<category id>/?search=<product id>
 * (the product id is EasyDrop's group id, the same as our product id).
 * The catalog sync records supplier key + category per product in src/data/supplier-index.json;
 * supplier ids per key are kept in src/data/easydrop-suppliers.json.
 * When either is unknown, fall back to EasyDrop's catalog search across all suppliers by article.
 */

export interface SupplierIndex {
  products: Record<string, { k?: string; c?: string }>;
}

export interface SupplierIds {
  suppliers: Record<string, { id: number | string; name?: string }>;
}

const EASYDROP = 'https://easydrop.one';

// The Prom export writes category ids as this account's prefix + the EasyDrop category id
// (feed 1740596410804 = page category 10804, checked on easydrop.one 2026-12-22).
const FEED_CATEGORY_PREFIX = '17405964';

export function easydropCategory(feedCategory: string | undefined): string | undefined {
  const c = String(feedCategory || '').trim();
  if (!/^\d+$/.test(c)) return undefined;
  if (c.startsWith(FEED_CATEGORY_PREFIX) && c.length > FEED_CATEGORY_PREFIX.length) {
    return c.slice(FEED_CATEGORY_PREFIX.length);
  }
  return c;
}

export function buildEasydropUrl(
  productId: string | undefined,
  sku: string | undefined,
  index: SupplierIndex | null,
  ids: SupplierIds | null
): string {
  const pid = String(productId || '').trim();
  const entry = pid ? index?.products?.[pid] : undefined;
  const supplierId = entry?.k ? ids?.suppliers?.[entry.k]?.id : undefined;
  const category = easydropCategory(entry?.c);
  if (pid && supplierId && category && /^\d+$/.test(String(supplierId))) {
    return `${EASYDROP}/catalog-view/${supplierId}/${category}/?search=${encodeURIComponent(pid)}`;
  }
  // Catalog search across all suppliers; finds products by article and shows whose they are.
  const query = String(sku || '').trim() || pid;
  return `${EASYDROP}/catalog/0/?item-text=${encodeURIComponent(query)}&tags=`;
}

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src', 'data', file), 'utf-8')) as T;
  } catch {
    return null;
  }
}

export function easydropProductUrl(productId: string | undefined, sku: string | undefined): string {
  return buildEasydropUrl(
    productId,
    sku,
    readJson<SupplierIndex>('supplier-index.json'),
    readJson<SupplierIds>('easydrop-suppliers.json')
  );
}
