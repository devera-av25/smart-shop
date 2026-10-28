// Conservative cart matching: never infer that different pack sizes or prices are interchangeable.
// Comparing the whole normalized name keeps 115g ×6 distinct from 115g and 1L from 500mL.
export type DuplicateCandidate = {
  id: string;
  name: string;
  category: string;
  unitPriceMinor: number;
  quantity: number;
};

export type DuplicateResult<T extends DuplicateCandidate> =
  | { kind: 'same-item'; item: T }
  | { kind: 'different-details'; item: T; priceChanged: boolean; categoryChanged: boolean }
  | null;

export function normalizeItemName(name: string): string {
  return name.normalize('NFKC').toLowerCase()
    .replace(/[×✕]/g, 'x')
    // Normalize common product unit spacing without losing pack size or decimal precision.
    .replace(/(\d(?:\.\d+)?)\s+(ml|kg|g|l|oz|lb|pcs|pc)\b/g, '$1$2')
    .replace(/\s*x\s*(\d+)\b/g, 'x$1')
    .replace(/[,_/()\-]+/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

export function findCartDuplicate<T extends DuplicateCandidate>(
  cart: readonly T[],
  draft: Pick<DuplicateCandidate, 'name' | 'category' | 'unitPriceMinor'>,
): DuplicateResult<T> {
  const needle = normalizeItemName(draft.name);
  if (!needle) return null;
  const possible = cart.filter((item) => normalizeItemName(item.name) === needle);
  // Prefer matching the actual sellable item; the same display name may appear at
  // two prices or with manually corrected categories.
  const identical = possible.find((item) =>
    item.category === draft.category && item.unitPriceMinor === draft.unitPriceMinor);
  if (identical) return { kind: 'same-item', item: identical };
  const differing = possible[0];
  if (!differing) return null;
  return {
    kind: 'different-details', item: differing,
    priceChanged: differing.unitPriceMinor !== draft.unitPriceMinor,
    categoryChanged: differing.category !== draft.category,
  };
}
