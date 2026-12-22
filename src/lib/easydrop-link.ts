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
 * When either is unknown, fall back to EasyDrop's search across all suppliers by article.
 */

export interface SupplierIndex {
  products: Record<string, { k?: string; c?: string }>;
}

export interface SupplierIds {
  suppliers: Record<string, { id: number | string; name?: string }>;
}

const EASYDROP = 'https://easydrop.one';

export function buildEasydropUrl(
  productId: string | undefined,
  sku: string | undefined,
  index: SupplierIndex | null,
  ids: SupplierIds | null
): string {
  const pid = String(productId || '').trim();
  const entry = pid ? index?.products?.[pid] : undefined;
  const supplierId = entry?.k ? ids?.suppliers?.[entry.k]?.id : undefined;
  const category = entry?.c;
  if (pid && supplierId && category && /^\d+$/.test(String(supplierId)) && /^\d+$/.test(category)) {
    return `${EASYDROP}/catalog-view/${supplierId}/${category}/?search=${encodeURIComponent(pid)}`;
  }
  const query = String(sku || '').trim() || pid;
  return `${EASYDROP}/catalog-search?page=1&search=${encodeURIComponent(query)}`;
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
