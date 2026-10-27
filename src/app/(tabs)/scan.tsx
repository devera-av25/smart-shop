import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { parsePhpToMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

const categories = ['Groceries', 'Dairy', 'Household', 'Personal care', 'Other'];

export default function AddProductScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { addItem, loading, busy, error } = useShop();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Groceries');

  async function handleAdd() {
    const minor = parsePhpToMinor(price);
    if (!name.trim()) {
      Alert.alert('Product name required', 'Enter the item name before adding it.');
      return;
    }
    if (minor === null || minor <= 0) {
      Alert.alert('Invalid price', 'Enter a valid item price greater than zero, up to two decimal places.');
      return;
    }
    try {
      await addItem({ name: name.trim(), category, unitPriceMinor: minor });
      setName('');
      setPrice('');
      router.navigate('/cart');
    } catch (problem) {
      Alert.alert('Could not add item', problem instanceof Error ? problem.message : 'Please retry.');
    }
  }

  return (
    <Screen>
      <Text style={ui.kicker}>ADD TO CART</Text>
      <Text style={ui.title}>Add a product</Text>
      <Text style={ui.subtitle}>Manual entry is ready. Image scanning is the next implementation milestone.</Text>
      <Card>
        <SectionTitle>Photo scanning</SectionTitle>
        <View style={styles.placeholder}>
          <Text style={styles.camera}>📷</Text>
          <Text style={styles.placeholderTitle}>Camera and gallery coming next</Text>
          <Text style={styles.placeholderText}>We'll add real image extraction through a secure Supabase function. Prices will always be reviewed before use.</Text>
        </View>
      </Card>
      <Card>
        <SectionTitle>Enter an item manually</SectionTitle>
        {error && <Text style={{ color: colors.danger }}>{error}</Text>}
        <Text style={styles.fieldLabel}>Product name</Text>
        <TextInput
          accessibilityLabel="Product name"
          style={ui.input}
          placeholder="e.g. Fresh milk 1L"
          placeholderTextColor={colors.placeholder}
          value={name}
          onChangeText={setName}
          maxLength={100}
        />
        <Text style={styles.fieldLabel}>Unit price (₱)</Text>
        <TextInput
          accessibilityLabel="Unit price in Philippine pesos"
          style={ui.input}
          keyboardType="decimal-pad"
          placeholder="e.g. 110.50"
          placeholderTextColor={colors.placeholder}
          value={price}
          onChangeText={setPrice}
        />
        <Text style={styles.fieldLabel}>Category</Text>
        <View style={styles.chips}>
          {categories.map((candidate) => (
            <Pressable key={candidate} accessibilityRole="button"
              accessibilityState={{ selected: candidate === category }}
              onPress={() => setCategory(candidate)}
              style={[styles.chip, candidate === category && styles.selectedChip]}>
              <Text style={[styles.chipText, candidate === category && styles.selectedText]}>{candidate}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={ui.label}>Quantity defaults to 1. You can change it in your cart.</Text>
        <PrimaryButton label={busy ? 'Saving…' : 'Add to cart'} disabled={busy || loading || Boolean(error)}
          onPress={() => { void handleAdd(); }} />
      </Card>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  placeholder: { borderRadius: 14, padding: 20, alignItems: 'center', backgroundColor: colors.background, gap: 8 },
  camera: { fontSize: 30 },
  placeholderTitle: { color: colors.ink, fontWeight: '800', fontSize: 15, textAlign: 'center' },
  placeholderText: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  fieldLabel: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: -5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 30, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  selectedChip: { backgroundColor: colors.surfaceMuted, borderColor: colors.primary },
  chipText: { fontSize: 12, color: colors.muted, fontWeight: '700' },
  selectedText: { color: colors.primaryDeep },
});
