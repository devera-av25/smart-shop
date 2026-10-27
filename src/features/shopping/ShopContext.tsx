import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { totalItemsMinor } from './calculations';

export type CartItem = {
  id: string;
  name: string;
  category: string;
  unitPriceMinor: number;
  quantity: number;
};

export type Purchase = {
  id: string;
  purchasedAt: string;
  items: CartItem[];
  totalMinor: number;
};

type ItemDraft = Pick<CartItem, 'name' | 'category' | 'unitPriceMinor'>;
type ShopState = {
  budgetMinor: number;
  cart: CartItem[];
  purchases: Purchase[];
  estimatedMinor: number;
  spentMinor: number;
  setBudgetMinor: (value: number) => void;
  addItem: (value: ItemDraft) => void;
  changeQuantity: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  completeCheckout: () => boolean;
};

const ShopContext = createContext<ShopState | undefined>(undefined);

const sampleCart: CartItem[] = [
  { id: 'sample-1', name: 'Fresh milk 1L', category: 'Dairy', unitPriceMinor: 11000, quantity: 1 },
  { id: 'sample-2', name: 'Eggs (12 pcs)', category: 'Groceries', unitPriceMinor: 15000, quantity: 2 },
];

function nextId(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [budgetMinor, setBudgetMinor] = useState(200000);
  const [cart, setCart] = useState<CartItem[]>(sampleCart);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const estimatedMinor = totalItemsMinor(cart);
  const spentMinor = purchases.reduce((sum, purchase) => sum + purchase.totalMinor, 0);

  function addItem(value: ItemDraft) {
    setCart((previous) => [...previous, { ...value, quantity: 1, id: nextId() }]);
  }

  function changeQuantity(id: string, delta: number) {
    setCart((previous) => previous.map((item) => item.id === id
      ? { ...item, quantity: Math.max(1, item.quantity + delta) }
      : item));
  }

  function removeItem(id: string) {
    setCart((previous) => previous.filter((item) => item.id !== id));
  }

  function completeCheckout(): boolean {
    if (cart.length === 0) return false;
    const snapshot = cart.map((item) => ({ ...item }));
    const purchase: Purchase = {
      id: nextId(),
      purchasedAt: new Date().toISOString(),
      items: snapshot,
      totalMinor: totalItemsMinor(snapshot),
    };
    setPurchases((previous) => [purchase, ...previous]);
    setCart([]);
    return true;
  }

  const value = useMemo<ShopState>(() => ({
    budgetMinor, cart, purchases, estimatedMinor, spentMinor, setBudgetMinor,
    addItem, changeQuantity, removeItem, completeCheckout,
  }), [budgetMinor, cart, purchases, estimatedMinor, spentMinor]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopState {
  const state = useContext(ShopContext);
  if (!state) throw new Error('useShop must be inside ShopProvider');
  return state;
}
