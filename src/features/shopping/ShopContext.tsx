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
  tripId: string | null;
  purchasedAt: string;
  items: CartItem[];
  totalMinor: number;
};
export type ShoppingTrip = {
  id: string;
  label: string | null;
  budgetMinor: number | null;
  createdAt: string;
  completedAt: string | null;
  status: 'active' | 'completed' | 'cancelled';
};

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
  trip_id: string;
  purchased_at: string;
  total_minor: number;
  purchase_items: CartRow[];
};
type TripRow = {
  id: string; label: string | null; budget_minor: number | null; created_at: string;
  completed_at: string | null; status: ShoppingTrip['status'];
};
type ItemDraft = Pick<CartItem, 'name' | 'category' | 'unitPriceMinor'> & { photo?: PhotoDraft | null; reusedImagePath?: string | null };

type ShopState = {
  cloudMode: boolean;
  loading: boolean;
  busy: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  budgetMinor: number;
  currentTrip: ShoppingTrip | null;
  trips: ShoppingTrip[];
  tripSpentMinor: number;
  lifetimeSpentMinor: number;
  startNewTrip: (name: string | null, budgetMinor: number | null) => Promise<void>;
  updateTripPlan: (name: string | null, budgetMinor: number | null) => Promise<void>;
  cart: CartItem[];
  purchases: Purchase[];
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
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [trips, setTrips] = useState<ShoppingTrip[]>(supabaseConfigured ? [] :
    [{ id: 'demo-trip', label: null, budgetMinor: 200000, createdAt: new Date().toISOString(),
      completedAt: null, status: 'active' }]);
  const checkoutRequestKey = useRef<string | null>(null);
  const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);
  const [tripId, setTripId] = useState<string | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  // Guard every exposed snapshot before the async effect refreshes after a
  // sign-in or account switch. This prevents one account's history/cart from
  // appearing briefly for another user while Supabase reloads owner-scoped data.
  const ownerMatches = !supabaseConfigured || (Boolean(userId) && loadedForUserId === userId);
  const visibleCart = ownerMatches ? cart : [];
  const visiblePurchases = ownerMatches ? purchases : [];
  const estimatedMinor = totalItemsMinor(visibleCart);
  const visibleTrips = ownerMatches ? trips : [];
  const currentTrip = visibleTrips.find((trip) => trip.id === (supabaseConfigured ? tripId : 'demo-trip')) ?? null;
  const spentMinor = visiblePurchases
    .filter((purchase) => purchase.tripId === currentTrip?.id)
    .reduce((sum, purchase) => sum + purchase.totalMinor, 0);
  const lifetimeSpentMinor = visiblePurchases.reduce((sum, purchase) => sum + purchase.totalMinor, 0);

  const refresh = useCallback(async () => {
    const client = supabase;
    if (!client || !userId) return;
    setLoading(true);
    setError(null);
    try {
      const ensured = await client.rpc('ensure_shopping_state');
      if (ensured.error) throw ensured.error;
      if (!ensured.data) throw new Error('Could not start a shopping session');
      const activeTripId: string = ensured.data;

      const [tripResult, cartResult, purchaseResult] = await Promise.all([
        client.from('shopping_trips')
          .select('id,label,budget_minor,created_at,completed_at,status')
          .eq('user_id', userId).order('created_at', { ascending: false }),
        client.from('cart_items').select('id, name, category, unit_price_minor, quantity, image_path')
          .eq('user_id', userId).eq('trip_id', activeTripId).order('created_at', { ascending: true }),
        client.from('purchases').select(
          'id, trip_id, purchased_at, total_minor, purchase_items (id, name, category, quantity, unit_price_minor, image_path)'
        ).eq('user_id', userId).order('purchased_at', { ascending: false }),
      ]);
      if (tripResult.error) throw tripResult.error;
      if (cartResult.error) throw cartResult.error;
      if (purchaseResult.error) throw purchaseResult.error;

      // Avoid showing user A's response after a sign-out or account switch.
      if (currentUserRef.current !== userId) return;
      const currentCart = (cartResult.data ?? []) as CartRow[];
      const historic = (purchaseResult.data ?? []) as PurchaseRow[];
      const tripRows = (tripResult.data ?? []) as TripRow[];
      const allTrips: ShoppingTrip[] = tripRows.map((row) => ({
        id: row.id, label: row.label, createdAt: row.created_at, completedAt: row.completed_at,
        budgetMinor: row.budget_minor === null ? null : Number(row.budget_minor),
        status: row.status,
      }));
      const activeTrip = allTrips.find((item) => item.id === activeTripId);
      setTripId(activeTripId);
      setTrips(allTrips);
      setBudget(activeTrip?.budgetMinor ?? 0);
      setCart(currentCart.map(toCartItem));
      setPurchases(historic.map((purchase) => ({
        id: purchase.id,
        tripId: purchase.trip_id,
        purchasedAt: purchase.purchased_at,
        totalMinor: Number(purchase.total_minor),
        items: (purchase.purchase_items ?? []).map(toCartItem),
      })));
      setLoadedForUserId(userId);
    } catch (problem) {
      if (currentUserRef.current === userId) {
        setError(problem instanceof Error ? problem.message : 'Failed to load shopping data');
      }
    } finally {
      if (currentUserRef.current === userId) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    if (!userId) {
      setBudget(0);
      setCart([]);
      setPurchases([]);
      setTrips([]);
      checkoutRequestKey.current = null;
      setLoadedForUserId(null);
      setTripId(null);
      setLoading(false);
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

  async function updateTripPlan(name: string | null, amount: number | null): Promise<void> {
    if (amount !== null && (!Number.isSafeInteger(amount) || amount <= 0))
      throw new Error('Enter a valid trip budget');
    const trimmed = name?.trim() || null;
    if (trimmed && trimmed.length > 80) throw new Error('Trip name is too long');
    if (!supabaseConfigured) {
      setBudget(amount ?? 0);
      setTrips((list) => list.map((trip) => trip.status === 'active' ?
        { ...trip, label: trimmed, budgetMinor: amount } : trip));
      return;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Trip is not ready');
    await write(async () => {
      const { data, error: mutationError } = await client.from('shopping_trips')
        .update({ label: trimmed, budget_minor: amount }).eq('user_id', userId)
        .eq('id', tripId).eq('status', 'active').select('id').single();
      if (mutationError || !data) throw mutationError ?? new Error('Trip could not be updated');
      await refresh();
    });
  }

  async function setBudgetMinor(value: number): Promise<void> {
    await updateTripPlan(currentTrip?.label ?? null, value);
  }

  async function startNewTrip(name: string | null, amount: number | null): Promise<void> {
    if (visibleCart.length > 0) throw new Error('Checkout or remove cart items before starting a new trip');
    const trimmed = name?.trim() || null;
    if (trimmed && trimmed.length > 80) throw new Error('Trip name is too long');
    if (amount !== null && (!Number.isSafeInteger(amount) || amount <= 0))
      throw new Error('Enter a valid trip budget');
    if (!supabaseConfigured) {
      const now = new Date().toISOString();
      const id = nextId();
      setTrips((list) => [{ id, label: trimmed, budgetMinor: amount, createdAt: now,
        completedAt: null, status: 'active' }, ...list.map((trip) => trip.status === 'active' ?
        { ...trip, status: 'completed' as const, completedAt: now } : trip)]);
      setTripId(id);
      setBudget(amount ?? 0);
      checkoutRequestKey.current = null;
      return;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Trip is not ready');
    await write(async () => {
      const result = await client.rpc('start_new_shopping_trip', {
        p_label: trimmed, p_budget_minor: amount,
      });
      if (result.error) throw result.error;
      checkoutRequestKey.current = null;
      await refresh();
    });
  }

  async function addItem(value: ItemDraft): Promise<void> {
    const { photo, reusedImagePath, ...draft } = value;
    checkoutRequestKey.current = null;
    if (!supabaseConfigured) {
      setCart((previous) => [...previous, {
        ...draft, quantity: 1, id: nextId(), localUri: photo?.uri ?? null,
        imagePath: !photo ? reusedImagePath ?? null : null,
      }]);
      return;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Shopping session is not ready');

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

      const { error: mutationError } = await client.from('cart_items').insert({
        user_id: userId, trip_id: tripId, name: draft.name, category: draft.category,
        quantity: 1, unit_price_minor: draft.unitPriceMinor, image_path: imagePath,
      });
      if (mutationError) {
        // Best-effort cleanup if upload worked but row insertion failed.
        // An existing historical image may also be referenced by prior purchase
        // snapshots. Delete only a newly uploaded photo, never the reused one.
        if (uploadedImagePath) {
          await client.storage.from('product-photos').remove([uploadedImagePath]).catch(() => {});
        }
        throw mutationError;
      }
      await refresh();
    });
  }

  async function changeQuantity(id: string, delta: number): Promise<void> {
    const item = cart.find((entry) => entry.id === id);
    checkoutRequestKey.current = null;
    if (!item) return;
    const quantity = Math.max(1, item.quantity + delta);
    if (quantity === item.quantity) return;
    if (!supabaseConfigured) {
      setCart((previous) => previous.map((entry) => entry.id === id
        ? { ...entry, quantity } : entry));
      return;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Shopping session is not ready');
    await write(async () => {
      const { error: mutationError } = await client.from('cart_items')
        .update({ quantity }).eq('id', id).eq('trip_id', tripId).eq('user_id', userId);
      if (mutationError) throw mutationError;
      await refresh();
    });
  }

  async function removeItem(id: string): Promise<void> {
    checkoutRequestKey.current = null;
    if (!supabaseConfigured) {
      setCart((previous) => previous.filter((entry) => entry.id !== id));
      return;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Shopping session is not ready');
    await write(async () => {
      const { error: mutationError } = await client.from('cart_items')
        .delete().eq('id', id).eq('trip_id', tripId).eq('user_id', userId);
      if (mutationError) throw mutationError;
      await refresh();
    });
  }

  async function completeCheckout(): Promise<boolean> {
    if (visibleCart.length === 0) return false;
    if (!supabaseConfigured) {
      const snapshot = cart.map((item) => ({ ...item }));
      setPurchases((previous) => [{
        id: nextId(), tripId: tripId ?? 'demo-trip', purchasedAt: new Date().toISOString(),
        items: snapshot, totalMinor: totalItemsMinor(snapshot),
      }, ...previous]);
      setCart([]);
      return true;
    }
    const client = supabase;
    if (!client || !userId || !tripId) throw new Error('Shopping session is not ready');
    await write(async () => {
      // A stable key makes a retried checkout idempotent even if the original
      // request succeeded on the server but the response was interrupted.
      if (!checkoutRequestKey.current) {
        const h = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
        checkoutRequestKey.current = h()+h()+'-'+h()+'-4'+h().slice(1)+'-a'+h().slice(1)+'-'+h()+h()+h();
      }
      const result = await client.rpc('checkout_trip_batch', {
        p_trip_id: tripId, p_request_key: checkoutRequestKey.current,
      });
      if (result.error) throw result.error;
      await refresh();
      checkoutRequestKey.current = null;
    });
    return true;
  }

  const value: ShopState = {
    cloudMode: supabaseConfigured, loading, busy, error, refresh,
    budgetMinor: ownerMatches ? budgetMinor : 0,
    currentTrip, trips: visibleTrips, tripSpentMinor: spentMinor, lifetimeSpentMinor,
    startNewTrip, updateTripPlan,
    cart: visibleCart, purchases: visiblePurchases, estimatedMinor, spentMinor,
    setBudgetMinor, addItem, changeQuantity, removeItem, completeCheckout,
  };
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopState {
  const value = useContext(ShopContext);
  if (!value) throw new Error('useShop must be inside ShopProvider');
  return value;
}
