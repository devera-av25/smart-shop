import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { totalItemsMinor } from './calculations';
import { resolveOwnedHistoricalImagePath } from './remembered-products';
import { decode } from 'base64-arraybuffer';

export type CartItem = {
  id: string;
  name: string;
  category: string;
  unitPriceMinor: number;
  quantity: number;
  imagePath?: string | null;
  localUri?: string | null;
};

export type PhotoDraft = { uri: string; base64: string };

export type Purchase = {
  id: string;
  purchasedAt: string;
  items: CartItem[];
  totalMinor: number;
  tripId?: string;
};

export type ShoppingTrip = { id: string; name: string | null; budgetMinor: number; status: 'active' | 'completed' | 'cancelled'; createdAt: string; };

type CartRow = {
  id: string;
  name: string;
  category: string;
  unit_price_minor: number;
  quantity: number;
  image_path: string | null;
};
type PurchaseRow = {
  id: string;
  purchased_at: string;
  total_minor: number;
  trip_id: string;
  purchase_items: CartRow[];
};
type ItemDraft = Pick<CartItem, 'name' | 'category' | 'unitPriceMinor'> & { photo?: PhotoDraft | null; reusedImagePath?: string | null };

type ShopState = {
  cloudMode: boolean;
  loading: boolean;
  refreshing: boolean;
  ready: boolean;
  busy: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  budgetMinor: number;
  activeTrip: ShoppingTrip | null;
  trips: ShoppingTrip[];
  createTrip: (name: string | null, amount: number) => Promise<void>;
  selectTrip: (id: string) => Promise<void>;
  finishTrip: (id: string) => Promise<void>;
  editTrip: (id: string, name: string | null, amount: number) => Promise<void>;
  cart: CartItem[];
  purchases: Purchase[];
  recentTripPurchases: Purchase[];
  estimatedMinor: number;
  spentMinor: number;
  setBudgetMinor: (value: number) => Promise<void>;
  addItem: (value: ItemDraft) => Promise<void>;
  changeQuantity: (id: string, delta: number) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  completeCheckout: () => Promise<boolean>;
};

const ShopContext = createContext<ShopState | undefined>(undefined);

const sampleCart: CartItem[] = [
  { id: 'sample-1', name: 'Fresh milk 1L', category: 'Dairy', unitPriceMinor: 11000, quantity: 1 },
  { id: 'sample-2', name: 'Eggs (12 pcs)', category: 'Groceries', unitPriceMinor: 15000, quantity: 2 },
];

function nextId(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function toCartItem(row: CartRow): CartItem {
  return {
    id: row.id, name: row.name, category: row.category,
    unitPriceMinor: Number(row.unit_price_minor),
    quantity: row.quantity,
    imagePath: row.image_path,
  };
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const currentUserRef = useRef(userId);
  currentUserRef.current = userId;
  const [budgetMinor, setBudget] = useState(supabaseConfigured ? 0 : 200000);
  const [cart, setCart] = useState<CartItem[]>(supabaseConfigured ? [] : sampleCart);
  const demoCarts = useRef<Record<string, CartItem[]>>({ 'demo-trip': sampleCart });
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [recentTripPurchases, setRecentTripPurchases] = useState<Purchase[]>([]);
  const [activeSpentMinor, setActiveSpentMinor] = useState(0);
  const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);
  const loadedForUserIdRef = useRef<string | null>(null);
  const [tripId, setTripId] = useState<string | null>(null);
  const [trips, setTrips] = useState<ShoppingTrip[]>(supabaseConfigured ? [] : [{ id: 'demo-trip', name: 'My shopping', budgetMinor: 200000, status: 'active', createdAt: new Date().toISOString() }]);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  // Guard every exposed snapshot before the async effect refreshes after a
  // sign-in or account switch. This prevents one account's history/cart from
  // appearing briefly for another user while Supabase reloads owner-scoped data.
  const ownerMatches = !supabaseConfigured || (Boolean(userId) && loadedForUserId === userId);
  const ready = Boolean(ownerMatches);
  const visibleCart = ownerMatches && (supabaseConfigured ? Boolean(tripId) : true) ? cart : [];
  const visiblePurchases = ownerMatches ? purchases : [];
  const visibleTripPurchases = ownerMatches ? recentTripPurchases : [];
  const estimatedMinor = totalItemsMinor(visibleCart);
  const visibleTrips = ownerMatches ? trips : [];
  const activeTrip = visibleTrips.find((t) => t.id === (tripId ?? (!supabaseConfigured && trips.length === 1 && trips[0].status === 'active' ? 'demo-trip' : ''))) ?? null;
  const spentMinor = ownerMatches && activeTrip ? activeSpentMinor : 0;

  const refresh = useCallback(async () => {
    const client = supabase;
    if (!client || !userId) return;
    if (loadedForUserIdRef.current === userId) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const ensured = await client.rpc('ensure_shopping_state');
      if (ensured.error) throw ensured.error;
      const activeTripId: string | null = ensured.data;

      // Initial hydration is intentionally bounded: only the selected trip,
      // one active cart, and recent snapshots used for Buy Again.
      // History and Insights load their own paginated/aggregated data.
      const purchaseSelection =
        'id, trip_id, purchased_at, total_minor, purchase_items (id, name, category, quantity, unit_price_minor, image_path)';
      const [tripResult, cartResult, purchaseResult, tripRecentResult, spentResult] = await Promise.all([
        client.from('shopping_trips')
          .select('id, name, budget_minor, status, created_at').eq('user_id', userId)
          .eq('id', activeTripId ?? '').maybeSingle(),
        client.from('cart_items').select('id, name, category, unit_price_minor, quantity, image_path')
          .eq('user_id', userId).eq('trip_id', activeTripId ?? '')
          .order('created_at', { ascending: true }),
        client.from('purchases').select(purchaseSelection).eq('user_id', userId)
          .order('purchased_at', { ascending: false }).order('id', { ascending: false }).limit(40),
        client.from('purchases').select(purchaseSelection).eq('user_id', userId)
          .eq('trip_id', activeTripId ?? '').order('purchased_at', { ascending: false }).limit(2),
        activeTripId
          ? client.rpc('get_trip_spending_total', { p_trip_id: activeTripId })
          : Promise.resolve({ data: 0, error: null }),
      ]);
      if (tripResult.error) throw tripResult.error;
      if (cartResult.error) throw cartResult.error;
      if (purchaseResult.error) throw purchaseResult.error;
      if (tripRecentResult.error) throw tripRecentResult.error;
      if (spentResult.error) throw spentResult.error;

      if (currentUserRef.current !== userId) return;
      const toPurchase = (purchase: PurchaseRow): Purchase => ({
        id: purchase.id,
        purchasedAt: purchase.purchased_at,
        totalMinor: Number(purchase.total_minor),
        tripId: purchase.trip_id,
        items: (purchase.purchase_items ?? []).map(toCartItem),
      });
      const active = tripResult.data ? {
        id: tripResult.data.id,
        name: tripResult.data.name,
        budgetMinor: Number(tripResult.data.budget_minor),
        status: tripResult.data.status,
        createdAt: tripResult.data.created_at,
      } as ShoppingTrip : null;
      setTrips(active ? [active] : []);
      setTripId(active?.id ?? null);
      setBudget(active?.budgetMinor ?? 0);
      setActiveSpentMinor(Number(spentResult.data ?? 0));
      setCart(((cartResult.data ?? []) as CartRow[]).map(toCartItem));
      setPurchases(((purchaseResult.data ?? []) as PurchaseRow[]).map(toPurchase));
      setRecentTripPurchases(((tripRecentResult.data ?? []) as PurchaseRow[]).map(toPurchase));
      loadedForUserIdRef.current = userId;
      setLoadedForUserId(userId);
    } catch (problem) {
      if (currentUserRef.current === userId) {
        setError(problem instanceof Error ? problem.message : 'Failed to load shopping data');
      }
    } finally {
      if (currentUserRef.current === userId) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    if (!userId) {
      setBudget(0);
      setCart([]);
      setPurchases([]);
      setRecentTripPurchases([]);
      setActiveSpentMinor(0);
      loadedForUserIdRef.current = null;
      setLoadedForUserId(null);
      setTripId(null);
      setTrips([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return;
    }
    void refresh();
  }, [userId, refresh]);

  async function write(action: () => Promise<void>): Promise<void> {
    if (busyRef.current) throw new Error('A shopping update is already in progress');
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function createTrip(name: string | null, amount: number): Promise<void> {
    if (!supabaseConfigured) {
      const trip: ShoppingTrip = { id: nextId(), name: name?.trim() || null, budgetMinor: amount, status: 'active', createdAt: new Date().toISOString() };
      setTrips((old) => [trip, ...old]); demoCarts.current[trip.id] = []; setTripId(trip.id);
      setBudget(amount); setCart([]); setActiveSpentMinor(0); setRecentTripPurchases([]); return;
    }
    if (!supabase || !userId) throw new Error('Please sign in');
    await write(async () => {
      const { error } = await supabase!.rpc('create_shopping_trip', { p_budget_minor: amount, p_name: name?.trim() || null });
      if (error) throw error;
      await refresh();
    });
  }

  async function selectTrip(id: string): Promise<void> {
    if (!supabaseConfigured) {
      setTripId(id);
      setBudget(trips.find((t) => t.id === id)?.budgetMinor ?? 0);
      setCart(demoCarts.current[id] ?? []);
      const matched = purchases.filter((purchase) => purchase.tripId === id);
      setActiveSpentMinor(matched.reduce((total, purchase) => total + purchase.totalMinor, 0));
      setRecentTripPurchases(matched.slice(0, 2));
      return;
    }
    if (!supabase || !userId) throw new Error('Please sign in');
    await write(async () => {
      const { error } = await supabase!.rpc('select_shopping_trip', { p_trip_id: id });
      if (error) throw error;
      await refresh();
    });
  }

  async function editTrip(id: string, name: string | null, amount: number): Promise<void> {
    if (!supabaseConfigured) {
      setTrips((old) => old.map((t) => t.id === id ? { ...t, name: name?.trim() || null, budgetMinor: amount } : t));
      if (tripId === id || (tripId === null && id === 'demo-trip')) setBudget(amount);
      return;
    }
    if (!supabase || !userId) throw new Error('Please sign in');
    await write(async () => {
      const { error } = await supabase!.rpc('update_shopping_trip', { p_trip_id: id, p_name: name?.trim() || null, p_budget_minor: amount });
      if (error) throw error;
      await refresh();
    });
  }

  async function finishTrip(id: string): Promise<void> {
    if (!supabaseConfigured) {
      setTrips((old) => old.map((t) => t.id === id ? { ...t, status: 'completed' } : t));
      if ((tripId ?? 'demo-trip') === id) {
        setTripId(null); setBudget(0); setCart([]);
        setActiveSpentMinor(0); setRecentTripPurchases([]);
      }
      return;
    }
    if (!supabase || !userId) throw new Error('Please sign in');
    await write(async () => {
      const { error } = await supabase!.rpc('finish_shopping_trip', { p_trip_id: id });
      if (error) throw error;
      await refresh();
    });
  }

  async function setBudgetMinor(value: number): Promise<void> {
    if (!activeTrip) throw new Error('Create a trip first');
    await editTrip(activeTrip.id, activeTrip.name, value);
  }

  async function addItem(value: ItemDraft): Promise<void> {
    const { photo, reusedImagePath, ...draft } = value;
    if (!supabaseConfigured) {
      if (!activeTrip) throw new Error('Start a trip first');
      setCart((previous) => { const next = [...previous, {
        ...draft, quantity: 1, id: nextId(), localUri: photo?.uri ?? null,
        imagePath: !photo ? reusedImagePath ?? null : null,
      }]; if (activeTrip) demoCarts.current[activeTrip.id] = next; return next; });
      return;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Start a shopping trip first');

    await write(async () => {
      // Only allow reusing a photo belonging to this account's completed
      // purchases for the same sellable product. The old object stays private.
      let imagePath: string | null = null;
      let uploadedImagePath: string | null = null;
      if (!photo && reusedImagePath) {
        imagePath = resolveOwnedHistoricalImagePath(
          userId, draft.name, reusedImagePath, visiblePurchases,
        );
      }
      if (photo) {
        if (photo.base64.length * 0.75 > 5 * 1024 * 1024) {
          throw new Error('The photo exceeds 5 MB. Try taking another photo.');
        }
        // A new randomized path avoids overwriting previous purchases or users' photos.
        imagePath = userId + '/' + nextId() + '.jpg';
        uploadedImagePath = imagePath;
        const result = await client.storage.from('product-photos').upload(
          imagePath, decode(photo.base64), { contentType: 'image/jpeg', upsert: false },
        );
        if (result.error) throw result.error;
      }

      const { data: inserted, error: mutationError } = await client.from('cart_items').insert({
        user_id: userId, trip_id: tripId, name: draft.name, category: draft.category,
        quantity: 1, unit_price_minor: draft.unitPriceMinor, image_path: imagePath,
      }).select('id, name, category, unit_price_minor, quantity, image_path').single();
      if (mutationError) {
        // Best-effort cleanup if upload worked but row insertion failed.
        // An existing historical image may also be referenced by prior purchase
        // snapshots. Delete only a newly uploaded photo, never the reused one.
        if (uploadedImagePath) {
          await client.storage.from('product-photos').remove([uploadedImagePath]).catch(() => {});
        }
        throw mutationError;
      }
      if (!inserted) throw new Error('The newly added item could not be found.');
      // A cart edit must not reload historical receipts or unrelated trips.
      if (currentUserRef.current === userId) {
        setCart((old) => [...old, {
          ...toCartItem(inserted as CartRow), localUri: photo?.uri ?? null,
        }]);
      }
    });
  }

  async function changeQuantity(id: string, delta: number): Promise<void> {
    const item = cart.find((entry) => entry.id === id);
    if (!item) return;
    const quantity = Math.max(1, item.quantity + delta);
    if (quantity === item.quantity) return;
    if (!supabaseConfigured) {
      setCart((previous) => { const next = previous.map((entry) => entry.id === id
        ? { ...entry, quantity } : entry); if (activeTrip) demoCarts.current[activeTrip.id] = next; return next; });
      return;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Shopping session is not ready');
    await write(async () => {
      const { data: updated, error: mutationError } = await client.from('cart_items')
        .update({ quantity }).eq('id', id).eq('trip_id', tripId).eq('user_id', userId)
        .select('quantity').single();
      if (mutationError) throw mutationError;
      if (currentUserRef.current === userId && updated) {
        setCart((old) => old.map((entry) => entry.id === id
          ? { ...entry, quantity: Number(updated.quantity) } : entry));
      }
    });
  }

  async function removeItem(id: string): Promise<void> {
    if (!supabaseConfigured) {
      setCart((previous) => { const next = previous.filter((entry) => entry.id !== id); if (activeTrip) demoCarts.current[activeTrip.id] = next; return next; });
      return;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Shopping session is not ready');
    await write(async () => {
      const { error: mutationError } = await client.from('cart_items')
        .delete().eq('id', id).eq('trip_id', tripId).eq('user_id', userId);
      if (mutationError) throw mutationError;
      if (currentUserRef.current === userId) {
        setCart((old) => old.filter((entry) => entry.id !== id));
      }
    });
  }

  async function completeCheckout(): Promise<boolean> {
    if (!activeTrip || visibleCart.length === 0) return false;
    if (!supabaseConfigured) {
      const snapshot = cart.map((item) => ({ ...item }));
      const purchase = {
        id: nextId(), purchasedAt: new Date().toISOString(),
        items: snapshot, totalMinor: totalItemsMinor(snapshot), tripId: activeTrip?.id,
      };
      setPurchases((previous) => [purchase, ...previous]);
      setRecentTripPurchases((previous) => [purchase, ...previous].slice(0, 2));
      setActiveSpentMinor((previous) => previous + purchase.totalMinor);
      setCart([]); if (activeTrip) demoCarts.current[activeTrip.id] = [];
      return true;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Shopping session is not ready');
    await write(async () => {
      const { error: checkoutError } = await client.rpc('checkout_trip', { p_trip_id: tripId });
      if (checkoutError) throw checkoutError;
      await refresh();
    });
    return true;
  }

  const value: ShopState = {
    cloudMode: supabaseConfigured, loading, refreshing, ready, busy, error, refresh,
    budgetMinor: ownerMatches ? budgetMinor : 0,
    activeTrip, trips: visibleTrips, createTrip, selectTrip, editTrip, finishTrip,
    cart: visibleCart, purchases: visiblePurchases, recentTripPurchases: visibleTripPurchases, estimatedMinor, spentMinor,
    setBudgetMinor, addItem, changeQuantity, removeItem, completeCheckout,
  };
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopState {
  const value = useContext(ShopContext);
  if (!value) throw new Error('useShop must be inside ShopProvider');
  return value;
}
