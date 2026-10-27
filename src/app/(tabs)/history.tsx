import { StyleSheet, Text, View } from 'react-native';
import { ProductPhoto } from '@/components/ProductPhoto';
import { Card, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

export default function HistoryScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { purchases, cloudMode, loading, error } = useShop();
  return (
    <Screen>
      <Text style={ui.kicker}>ACTUAL SPENDING</Text>
      <Text style={ui.title}>Purchase history</Text>
      <Text style={ui.subtitle}>Only confirmed checkouts appear here, never unfinished carts.</Text>
      {loading && <Text style={ui.subtitle}>Loading purchase history…</Text>}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {purchases.length === 0 && !loading && !error ? (
        <Card>
          <SectionTitle>No purchases yet</SectionTitle>
          <Text style={ui.subtitle}>Confirm a checkout from the cart to see your first purchase.</Text>
        </Card>
      ) : purchases.map((purchase) => (
        <Card key={purchase.id}>
          <View style={ui.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Completed shopping</Text>
              <Text style={ui.label}>{new Date(purchase.purchasedAt).toLocaleString()}</Text>
            </View>
            <Text style={styles.total}>{formatPhp(purchase.totalMinor)}</Text>
          </View>
          <View style={ui.divider} />
          {purchase.items.map((item) => (
            <View style={[ui.row, { gap: 12 }]} key={item.id}>
              <ProductPhoto imagePath={item.imagePath} localUri={item.localUri} label={item.name} size={54} />
              <Text style={styles.itemName}>{item.name} × {item.quantity}</Text>
              <Text style={styles.itemTotal}>{formatPhp(item.quantity * item.unitPriceMinor)}</Text>
            </View>
          ))}
        </Card>
      ))}
      <Text style={styles.note}>{cloudMode ? 'Signed-in purchases are saved to your Supabase account.' : 'Demo purchase history resets with an app restart.'}</Text>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  title: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  total: { color: colors.primaryDeep, fontSize: 17, fontWeight: '800' },
  itemName: { color: colors.muted, fontSize: 13, flex: 1 },
  itemTotal: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  note: { color: colors.muted, textAlign: 'center', fontSize: 12 },
});
