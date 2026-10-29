// Demo-mode pagination mirrors the cloud cursor order but never changes
// confirmed purchase snapshots or their associated trip IDs.
export const HISTORY_PAGE_SIZE = 5;

export type ReceiptPageItem = {
  id: string;
  purchasedAt: string;
  tripId?: string;
};

export function paginateDemoReceipts<T extends ReceiptPageItem>(
  receipts: readonly T[],
  pageIndex: number,
  pageSize = HISTORY_PAGE_SIZE,
): { items: T[]; hasNext: boolean } {
  if (!Number.isInteger(pageIndex) || pageIndex < 0 ||
      !Number.isInteger(pageSize) || pageSize < 1) {
    throw new Error('Invalid receipt page');
  }
  const sorted = [...receipts].sort((a, b) => {
    const byDate = Date.parse(b.purchasedAt) - Date.parse(a.purchasedAt);
    return byDate || b.id.localeCompare(a.id);
  });
  const start = pageIndex * pageSize;
  return {
    items: sorted.slice(start, start + pageSize),
    hasNext: sorted.length > start + pageSize,
  };
}
