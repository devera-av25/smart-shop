export const SHOP_CATEGORIES = ['Groceries', 'Dairy', 'Household', 'Personal care', 'Other'] as const;
export type ShopCategory = typeof SHOP_CATEGORIES[number];

export function isShopCategory(value: unknown): value is ShopCategory {
  return typeof value === 'string' && SHOP_CATEGORIES.some((item) => item === value);
}

// Lightweight offline category hints for manual typing and missing AI categories.
// Explicitly a suggestion, not a claim about the product's actual classification.
export function suggestCategory(name: string): ShopCategory | null {
  const text = name.toLowerCase().trim();
  if (!text) return null;
  if (/\b(milk|cheese|yogurt|yoghurt|butter|cream|kefir)\b/.test(text)) return 'Dairy';
  if (/\b(soap|shampoo|conditioner|toothpaste|toothbrush|lotion|deodorant|diaper|nappy|sanitary|skincare|facial|razor|sunscreen)\b/.test(text)) return 'Personal care';
  if (/\b(detergent|bleach|dishwash|dishwashing|disinfectant|cleaner|laundry|fabric softener|trash bag|garbage bag|tissue|toilet paper|paper towel)\b/.test(text)) return 'Household';
  if (/\b(rice|bread|egg|eggs|coffee|tea|sugar|flour|salt|pasta|noodle|noodles|oil|banana|apple|tomato|fish|chicken|beef|meat|snack|biscuits|cereal|canned)\b/.test(text)) return 'Groceries';
  return null;
}
