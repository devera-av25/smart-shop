import { normalizeItemName } from './cart-duplicates.ts';

// The caller supplies its own already-authorized purchase snapshots.
// Nothing is fetched or cached outside the signed-in user's ShopContext.
export type HistoricalCartItem = {
  name: string;
  category: string;
  unitPriceMinor: number;
  imagePath?: string | null;
};

export type HistoricalPurchase = {
  purchasedAt: string;
  items: readonly HistoricalCartItem[];
};

export type RememberedProduct = {
  key: string;
  name: string;
  category: string;
  lastPaidMinor: number;
  lastBoughtAt: string;
  imagePath: string | null;
};

// We use the most recent completed purchase, not an unsaved cart draft or AI
// guess. Full-name matching intentionally distinguishes sizes and multipacks.
export function getRecentProducts(
  purchases: readonly HistoricalPurchase[],
  limit = 8,
): RememberedProduct[] {
  if (limit <= 0) return [];
  const ordered = [...purchases].sort(
    (a, b) => Date.parse(b.purchasedAt) - Date.parse(a.purchasedAt),
  );
  const seen = new Set<string>();
  const result: RememberedProduct[] = [];
  for (const purchase of ordered) {
    for (const item of purchase.items) {
      const key = normalizeItemName(item.name);
      if (!key || !Number.isSafeInteger(item.unitPriceMinor) ||
          item.unitPriceMinor <= 0) continue;
      if (seen.has(key)) {
        // Keep the latest paid price, but recover a valid older photo when
        // the newest purchase happened to have no image.
        const existing = result.find((entry) => entry.key === key);
        if (existing && !existing.imagePath && existing.category === item.category && item.imagePath) {
          existing.imagePath = item.imagePath;
        }
        continue;
      }
      seen.add(key);
      result.push({
        key,
        name: item.name,
        category: item.category,
        lastPaidMinor: item.unitPriceMinor,
        lastBoughtAt: purchase.purchasedAt,
        imagePath: item.imagePath ?? null,
      });
      if (result.length >= limit) return result;
    }
  }
  return result;
}

export function findExactRecentProduct(
  products: readonly RememberedProduct[],
  typedName: string,
): RememberedProduct | null {
  const key = normalizeItemName(typedName);
  if (!key) return null;
  return products.find((product) => product.key === key) ?? null;
}

// Partial queries show clickable suggestions only: never silently apply an
// approximate match or a historical price.
export function searchRecentProducts(
  products: readonly RememberedProduct[],
  typedName: string,
  limit = 3,
): RememberedProduct[] {
  const query = normalizeItemName(typedName);
  if (query.length < 2 || limit <= 0) return [];
  return products.filter((p) => p.key.includes(query)).slice(0, limit);
}

export function rememberedProductDraft(product: RememberedProduct): {
  name: string;
  category: string;
  priceText: string;
} {
  // Price must be entered or explicitly confirmed at the shelf today.
  return { name: product.name, category: product.category, priceText: '' };
}


// Reject stale, cross-account, and different-item photo references before
// adding to the active cart. The server also enforces owner-scoped RLS for
// private object reads. A photo may be shared by multiple purchases safely.
export function resolveOwnedHistoricalImagePath(
  ownerId: string,
  productName: string,
  imagePath: string,
  purchases: readonly HistoricalPurchase[],
): string {
  const normalized = normalizeItemName(productName);
  if (!ownerId || !normalized || !imagePath.startsWith(ownerId + '/')) {
    throw new Error('Previous photo is unavailable for this account. Choose another photo.');
  }
  const isFromPurchase = purchases.some((purchase) =>
    purchase.items.some((item) =>
      item.imagePath === imagePath && normalizeItemName(item.name) === normalized));
  if (!isFromPurchase) {
    throw new Error('Previous photo is no longer associated with this product. Choose another photo.');
  }
  return imagePath;
}
