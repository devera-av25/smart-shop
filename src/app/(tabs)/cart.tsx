import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { ProductPhoto } from '@/components/ProductPhoto';
import { Card, PrimaryButton, ProgressBar, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp } from '@/features/shopping/calculations';
import { getBudgetGuidance } from '@/features/shopping/budget-guidance';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

export default function CartScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { cart, budgetMinor, spentMinor, estimatedMinor, changeQuantity, removeItem, completeCheckout, busy, loading, cloudMode, error } = useShop();
  const budget = getBudgetGuidance(budgetMinor, spentMinor, estimatedMinor);

  function confirmCheckout() {
    if (cart.length === 0 || busy || loading) return;
    Alert.alert('Confirm purchase',
      'Record ' + formatPhp(estimatedMinor) +
      ' as actual spending? This confirms the purchase and clears your current cart.' +
      (budget.status === 'over-budget'
        ? '\\n\\n⚠ Projected spending exceeds your overall budget by ' + formatPhp(budget.overByMinor) + '.'
        : ''),
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => {
        void (async () => {
          try {
            if (await completeCheckout()) router.navigate('/history');
          } catch (problem) {
            Alert.alert('Checkout failed', problem instanceof Error ? problem.message : 'Please retry.');
          }
        })();
      } },
    ]);
  }

  return (
    <Screen>
      <Text style={ui.kicker}>SHOPPING SESSION</Text>
      <Text style={ui.title}>My cart</Text>
      <Text style={ui.subtitle}>Edit quantities before checkout. Your cart is an estimate until you confirm.</Text>
      {loading && <Text style={ui.subtitle}>Loading your cart…</Text>}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      <Card>
        <SectionTitle>Budget before checkout</SectionTitle>
        <View style={ui.row}>
          <Text style={ui.label}>Completed purchases (actual)</Text>
          <Text style={styles.remaining}>{formatPhp(spentMinor)}</Text>
        </View>
        <View style={ui.row}>
          <Text style={ui.label}>This cart (planned, not spent)</Text>
          <Text style={styles.amount}>{formatPhp(estimatedMinor)}</Text>
        </View>
        {budget.hasBudget ? (
          <>
            <ProgressBar fraction={budget.progressFraction} danger={budget.status === 'over-budget'} />
            <View style={ui.row}>
              <Text style={ui.label}>Remaining if you checkout</Text>
              <Text style={[styles.remaining, budget.status === 'over-budget' && { color: colors.danger }]}>
                {formatPhp(budget.projectedRemainingMinor)}
              </Text>
            </View>
          </>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => router.push('/budget')}>
            <Text style={styles.link}>Set an overall budget to track your spending ↗</Text>
          </Pressable>
        )}
        {budget.status === 'over-budget' && (
          <Text accessibilityRole="alert" style={styles.warning}>
            ⚠ Your planned total exceeds the budget by {formatPhp(budget.overByMinor)}. You can still checkout.
          </Text>
        )}
        {budget.status === 'near-limit' && (
          <Text style={[styles.warning, { color: colors.warning }]}>
            ⚠ You are approaching your budget limit (80% or more planned).
          </Text>
        )}
        {budget.status === 'at-limit' && (
          <Text style={[styles.warning, { color: colors.warning }]}>
            Your completed purchases and cart use the full budget.
          </Text>
        )}
        <Text style={ui.label}>Cart totals are forecasts. Only confirmed checkout moves them into actual spending.</Text>
      </Card>
      <View style={ui.row}>
        <SectionTitle>Products ({cart.length})</SectionTitle>
        <Text style={styles.link} onPress={() => router.navigate('/scan')}>＋ Add item</Text>
      </View>
      {cart.length === 0 ? (
        <Card><Text style={ui.subtitle}>Your cart is empty. Add a product manually to begin.</Text></Card>
      ) : cart.map((item) => (
        <Card key={item.id}>
          <View style={ui.row}>
            <ProductPhoto imagePath={item.imagePath} localUri={item.localUri} label={item.name} size={68} />
            <View style={{ flex: 1, paddingHorizontal: 7, gap: 4 }}>
              <Text style={styles.productName}>{item.name}</Text>
              <Text style={ui.label}>{item.category} · {formatPhp(item.unitPriceMinor)} each</Text>
            </View>
            <Text style={styles.productTotal}>{formatPhp(item.unitPriceMinor * item.quantity)}</Text>
          </View>
          <View style={ui.row}>
            <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + item.name}
              onPress={() => { void removeItem(item.id).catch((problem: unknown) =>
                Alert.alert('Could not remove item', problem instanceof Error ? problem.message : 'Please retry.')); }}>
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
            <View style={styles.quantityControls}>
              <Pressable accessibilityRole="button" accessibilityLabel={'Decrease ' + item.name}
                onPress={() => { void changeQuantity(item.id, -1).catch((problem: unknown) =>
                  Alert.alert('Could not change quantity', problem instanceof Error ? problem.message : 'Please retry.')); }} style={styles.qtyButton}>
                <Text style={styles.qtyText}>−</Text>
              </Pressable>
              <Text style={styles.qtyNumber}>{item.quantity}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={'Increase ' + item.name}
                onPress={() => { void changeQuantity(item.id, 1).catch((problem: unknown) =>
                  Alert.alert('Could not change quantity', problem instanceof Error ? problem.message : 'Please retry.')); }} style={styles.qtyButton}>
                <Text style={styles.qtyText}>＋</Text>
              </Pressable>
            </View>
          </View>
        </Card>
      ))}
      <PrimaryButton label="Confirm checkout" disabled={cart.length === 0 || busy || loading || Boolean(error)} onPress={confirmCheckout} />
      <Text style={styles.note}>{cloudMode ? 'Purchases are saved securely to Supabase.' : 'Demo only: shopping data resets when the app restarts.'}</Text>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  amount: { fontSize: 22, fontWeight: '900', color: colors.ink },
  remaining: { fontWeight: '800', color: colors.primaryDeep },
  warning: { fontSize: 13, color: colors.danger, fontWeight: '700' },
  link: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  productName: { color: colors.ink, fontWeight: '800', fontSize: 16 },
  productTotal: { color: colors.ink, fontWeight: '800', fontSize: 15 },
  remove: { color: colors.danger, fontSize: 13, fontWeight: '700', paddingVertical: 8 },
  quantityControls: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  qtyButton: { backgroundColor: colors.surfaceMuted, borderRadius: 10, width: 38, height: 36, justifyContent: 'center', alignItems: 'center' },
  qtyText: { color: colors.primaryDeep, fontWeight: '900', fontSize: 21 },
  qtyNumber: { color: colors.ink, fontWeight: '800', fontSize: 16, minWidth: 14, textAlign: 'center' },
  note: { color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 18 },
});
