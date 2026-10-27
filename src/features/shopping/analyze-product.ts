import { supabase } from '@/lib/supabase';
import { isShopCategory, suggestCategory, type ShopCategory } from './category-suggestions';

export type ScanSuggestion = {
  productName: string | null;
  priceText: string | null;
  category: ShopCategory;
  confidence: 'high' | 'medium' | 'low';
  multipleProducts: boolean;
  note: string;
  remainingToday: number | null;
  unlimitedScans: boolean;
};

type CloudResult = {
  product_name?: unknown;
  price_text?: unknown;
  category?: unknown;
  confidence?: unknown;
  multiple_products?: unknown;
  note?: unknown;
  remaining_today?: unknown;
  unlimited_scans?: unknown;
};

export async function analyzeProductPhoto(base64: string): Promise<ScanSuggestion> {
  if (!supabase) throw new Error('Sign in to use AI photo analysis.');

  const { data, error } = await supabase.functions.invoke<CloudResult>(
    'analyze-product',
    { body: { image_base64: base64 } },
  );
  if (error) {
    let message = 'Image analysis is unavailable. You can enter the details manually.';
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      try {
        const body: unknown = await context.json();
        if (body && typeof body === 'object' && 'message' in body &&
            typeof body.message === 'string') message = body.message;
      } catch { /* Keep a safe fallback. */ }
    }
    throw new Error(message);
  }

  if (!data || typeof data !== 'object') throw new Error('No AI suggestions were returned.');
  const name = typeof data.product_name === 'string'
    ? data.product_name.trim().slice(0, 100) || null : null;
  const rawPrice = typeof data.price_text === 'string' ? data.price_text.trim() : null;
  const priceText = !data.multiple_products && rawPrice &&
    /^\d{1,6}(?:\.\d{1,2})?$/.test(rawPrice) && Number(rawPrice) > 0 ? rawPrice : null;
  const category: ShopCategory = isShopCategory(data.category)
    ? data.category : (suggestCategory(name ?? '') ?? 'Other');
  return {
    productName: name,
    priceText: data.confidence === 'low' ? null : priceText,
    category,
    confidence: data.confidence === 'high' || data.confidence === 'medium'
      ? data.confidence : 'low',
    multipleProducts: data.multiple_products === true,
    note: typeof data.note === 'string' ? data.note.slice(0, 100) : '',
    remainingToday: typeof data.remaining_today === 'number' ? data.remaining_today : null,
    unlimitedScans: data.unlimited_scans === true,
  };
}
