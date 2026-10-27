import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { ProductPhoto } from '@/components/ProductPhoto';
import { Card, PrimaryButton, ProgressBar, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, remainingMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

export default function CartScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { cart, budgetMinor, spentMinor, estimatedMinor, changeQuantity, removeItem, completeCheckout, busy, loading, cloudMode, error } = useShop();
  const projected = remainingMinor(budgetMinor, spentMinor, estimatedMinor);

  function confirmCheckout() {
    if (cart.length === 0 || busy || loading) return;
    Alert.alert('Confirm purchase', 'Record ' + formatPhp(estimatedMinor) + ' as actual spending? This confirms the purchase and clears your current cart.', [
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
        <View style={ui.row}>
          <Text style={ui.label}>Estimated cart total</Text>
          <Text style={styles.amount}>{formatPhp(estimatedMinor)}</Text>
        </View>
        <ProgressBar
          fraction={budgetMinor > 0 ? (spentMinor + estimatedMinor) / budgetMinor : 0}
          danger={projected < 0}
        />
        <View style={ui.row}>
          <Text style={ui.label}>Remaining after checkout</Text>
          <Text style={[styles.remaining, projected < 0 && { color: colors.danger }]}>
            {formatPhp(projected)}
          </Text>
        </View>
        {projected < 0 && <Text style={styles.warning}>⚠ This cart exceeds your remaining budget.</Text>}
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
