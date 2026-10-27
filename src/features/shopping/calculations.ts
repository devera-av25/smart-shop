export type MoneyItem = {
  unitPriceMinor: number;
  quantity: number;
};

// Money is stored in minor units (e.g., centavos), not floating point pesos.
export function totalItemsMinor(items: readonly MoneyItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceMinor * item.quantity, 0);
}

export function remainingMinor(budgetMinor: number, spentMinor: number, cartMinor = 0): number {
  return budgetMinor - spentMinor - cartMinor;
}

export function parsePhpToMinor(value: string): number | null {
  const normalized = value.trim().replace(/,/g, '');
  if (!/^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/.test(normalized)) return null;
  const parts = normalized.split('.');
  const pesos = Number(parts[0]);
  const cents = Number((parts[1] ?? '').padEnd(2, '0'));
  const result = pesos * 100 + cents;
  return Number.isSafeInteger(result) && result >= 0 ? result : null;
}

export function formatPhp(minor: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function percentageUsed(spentMinor: number, budgetMinor: number): number {
  if (budgetMinor <= 0) return spentMinor > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, (spentMinor / budgetMinor) * 100));
}
