import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppDialog, type DialogConfig, type DialogAction } from '@/components/AppDialog';
import { AppIcon } from '@/components/AppIcon';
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
  const { cart, budgetMinor, spentMinor, estimatedMinor, currentTrip, changeQuantity, removeItem, completeCheckout, busy, loading, error } = useShop();
  const budget = getBudgetGuidance(budgetMinor, spentMinor, estimatedMinor);
  const [dialog, setDialog] = useState<DialogConfig | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);

  function errorMessage() {
    setActionError('Could not update your cart. Check your connection and try again.');
  }

  function dismissDialog() {
    const onDismiss = dialog?.onDismiss;
    setDialog(null);
    onDismiss?.();
  }

  function runDialogAction(action: DialogAction) {
    setDialog(null);
    action.onPress();
  }

  async function checkout() {
    if (checkingOut || busy) return;
    setCheckingOut(true);
    setActionError(null);
    try {
      if (await completeCheckout()) router.navigate('/history');
    } catch {
      setActionError('Checkout did not complete. Your items are still in the cart.');
    } finally {
      setCheckingOut(false);
    }
  }

  function askRemove(id: string, name: string) {
    if (busy || checkingOut) return;
    setDialog({
      title: 'Remove item?',
      message: name + ' will be removed from your cart.',
      actions: [
        { label: 'Keep item', kind: 'secondary', onPress: () => {} },
        { label: 'Remove item', kind: 'danger', onPress: () => {
          setActionError(null);
          void removeItem(id).catch(errorMessage);
        } },
      ],
    });
  }

  function confirmCheckout() {
    if (cart.length === 0 || busy || loading || checkingOut) return;
    setDialog({
      title: 'Confirm checkout?',
      message: 'Record ' + formatPhp(estimatedMinor) + ' as a purchase for ' + (currentTrip?.label || 'this trip') + '? You can keep shopping at another store under the same limit.' +
        (budget.status === 'over-budget' ?
          '\n\nThis would exceed your budget by ' + formatPhp(budget.overByMinor) + '.' : ''),
      actions: [
        { label: 'Keep shopping', kind: 'secondary', onPress: () => {} },
        { label: 'Complete checkout', kind: 'primary', onPress: () => { void checkout(); } },
      ],
    });
  }

  return (
    <Screen>
      <Text style={ui.title}>My cart</Text>
      <Text style={ui.subtitle}>
        {currentTrip?.label || 'Current trip'} · Checkout records a purchase without ending the trip.
      </Text>
      {loading && <Text style={ui.subtitle}>Loading your cart…</Text>}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {actionError && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{actionError}</Text>}
      <Card>
        <SectionTitle>Spending overview</SectionTitle>
        <View style={ui.row}>
          <Text style={ui.label}>Spent this trip (actual)</Text>
          <Text style={styles.remaining}>{formatPhp(spentMinor)}</Text>
        </View>
        <View style={ui.row}>
          <Text style={ui.label}>Current cart (planned)</Text>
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
            <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.link}>Set spending limit</Text>
              <AppIcon name="arrow-up-right" color={colors.primaryDeep} size={16} />
            </View>
          </Pressable>
        )}
        {budget.status === 'over-budget' && (
          <Text accessibilityRole="alert" style={styles.warning}>
            This trip would exceed its limit by {formatPhp(budget.overByMinor)}. You can still checkout.
          </Text>
        )}
        {budget.status === 'near-limit' && (
          <Text style={[styles.warning, { color: colors.warning }]}>
            You are approaching your budget limit (80% or more planned).
          </Text>
        )}
        {budget.status === 'at-limit' && (
          <Text style={[styles.warning, { color: colors.warning }]}>
            Your completed purchases and cart use the full budget.
          </Text>
        )}

      </Card>
      <View style={ui.row}>
        <SectionTitle>Products ({cart.length})</SectionTitle>
        <Pressable accessibilityRole="button" accessibilityLabel="Add another product"
          onPress={() => router.navigate('/scan')} style={styles.addLink}>
          <AppIcon name="plus" color={colors.primaryDeep} size={17} />
          <Text style={styles.link}>Add item</Text>
        </Pressable>
      </View>
      {cart.length === 0 ? (
        <Card><Text style={ui.subtitle}>Your cart is empty. Add a product manually to begin.</Text></Card>
      ) : cart.map((item) => (
        <Card key={item.id}>
          <View style={styles.productTopRow}>
            <ProductPhoto imagePath={item.imagePath} localUri={item.localUri} label={item.name} size={62} />
            <View style={styles.productDetails}>
              <Text style={styles.productName}>{item.name}</Text>
              <View style={styles.productPriceRow}>
                <Text style={styles.productMeta}>{item.category} · {formatPhp(item.unitPriceMinor)} each</Text>
                <Text style={styles.productTotal}>{formatPhp(item.unitPriceMinor * item.quantity)}</Text>
              </View>
            </View>
          </View>
          <View style={ui.row}>
            <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + item.name}
              onPress={() => askRemove(item.id, item.name)} style={styles.removeButton}>
              <AppIcon name="trash-2" size={17} color={colors.danger} />
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
            <View style={styles.quantityControls}>
              <Pressable accessibilityRole="button" accessibilityLabel={'Decrease ' + item.name}
                disabled={busy || checkingOut}
                onPress={() => { void changeQuantity(item.id, -1).catch(errorMessage); }} style={styles.qtyButton}>
                <AppIcon name="minus" color={colors.primaryDeep} size={19} />
              </Pressable>
              <Text style={styles.qtyNumber}>{item.quantity}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={'Increase ' + item.name}
                disabled={busy || checkingOut}
                onPress={() => { void changeQuantity(item.id, 1).catch(errorMessage); }} style={styles.qtyButton}>
                <AppIcon name="plus" color={colors.primaryDeep} size={19} />
              </Pressable>
            </View>
          </View>
        </Card>
      ))}
      <PrimaryButton label={checkingOut ? 'Completing checkout…' : 'Confirm checkout'}
        disabled={cart.length === 0 || busy || loading || checkingOut || Boolean(error)} onPress={confirmCheckout} />
      <AppDialog value={dialog} onAction={runDialogAction} onDismiss={dismissDialog} />
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  addLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4 },
  removeButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingRight: 8 },
  amount: { fontSize: 22, fontWeight: '900', color: colors.ink },
  remaining: { fontWeight: '800', color: colors.primaryDeep },
  warning: { fontSize: 13, color: colors.danger, fontWeight: '700' },
  link: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  productTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  productDetails: { flex: 1, minWidth: 0, gap: 7 },
  productName: { color: colors.ink, fontWeight: '800', fontSize: 15, lineHeight: 21 },
  productPriceRow: { flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 10, rowGap: 5 },
  productMeta: { color: colors.muted, fontSize: 12, lineHeight: 18, flexShrink: 1 },
  productTotal: { color: colors.primaryDeep, fontWeight: '900', fontSize: 14,
    lineHeight: 20, textAlign: 'right' },
  remove: { color: colors.danger, fontSize: 13, fontWeight: '700', paddingVertical: 8 },
  quantityControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyButton: { backgroundColor: colors.surfaceMuted, borderRadius: 12, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  qtyText: { color: colors.primaryDeep, fontWeight: '900', fontSize: 21 },
  qtyNumber: { color: colors.ink, fontWeight: '800', fontSize: 16, minWidth: 14, textAlign: 'center' },
  note: { color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 18 },
});
