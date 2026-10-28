import { remainingMinor } from './calculations.ts';

export type BudgetStatus = 'no-budget' | 'on-track' | 'near-limit' | 'at-limit' | 'over-budget';

export type BudgetGuidance = {
  hasBudget: boolean;
  status: BudgetStatus;
  previewStatus: BudgetStatus | null;
  actualRemainingMinor: number;
  projectedRemainingMinor: number;
  previewRemainingMinor: number | null;
  spentAndPlannedMinor: number;
  previewSpentAndPlannedMinor: number | null;
  overByMinor: number;
  previewOverByMinor: number | null;
  progressFraction: number;
};

// Current cart spending is planned, not actually spent. The only actual spending
// source is completed purchase history. All money amounts are integer centavos.
export function getBudgetStatus(budgetMinor: number, totalMinor: number): BudgetStatus {
  if (budgetMinor <= 0) return 'no-budget';
  if (totalMinor > budgetMinor) return 'over-budget';
  if (totalMinor === budgetMinor) return 'at-limit';
  // Gentle warning when planned + paid spending reaches 80% of the limit.
  if (totalMinor / budgetMinor >= 0.8) return 'near-limit';
  return 'on-track';
}

export function getBudgetGuidance(
  budgetMinor: number,
  spentMinor: number,
  cartMinor: number,
  draftAdditionMinor?: number | null,
): BudgetGuidance {
  const hasBudget = budgetMinor > 0;
  const spentAndPlannedMinor = spentMinor + cartMinor;
  const projectedRemainingMinor = remainingMinor(budgetMinor, spentMinor, cartMinor);
  const previewAvailable = typeof draftAdditionMinor === 'number' &&
    Number.isSafeInteger(draftAdditionMinor) && draftAdditionMinor > 0;
  const previewSpentAndPlannedMinor = previewAvailable
    ? spentAndPlannedMinor + draftAdditionMinor!
    : null;
  const previewRemainingMinor = previewSpentAndPlannedMinor === null
    ? null
    : budgetMinor - previewSpentAndPlannedMinor;
  const status = getBudgetStatus(budgetMinor, spentAndPlannedMinor);
  const previewStatus = previewSpentAndPlannedMinor === null ? null
    : getBudgetStatus(budgetMinor, previewSpentAndPlannedMinor);
  return {
    hasBudget,
    status,
    previewStatus,
    actualRemainingMinor: remainingMinor(budgetMinor, spentMinor),
    projectedRemainingMinor,
    previewRemainingMinor,
    spentAndPlannedMinor,
    previewSpentAndPlannedMinor,
    overByMinor: hasBudget ? Math.max(0, -projectedRemainingMinor) : 0,
    previewOverByMinor: previewRemainingMinor === null ? null
      : hasBudget ? Math.max(0, -previewRemainingMinor) : 0,
    progressFraction: hasBudget ? Math.max(0, Math.min(1, spentAndPlannedMinor / budgetMinor)) : 0,
  };
}
