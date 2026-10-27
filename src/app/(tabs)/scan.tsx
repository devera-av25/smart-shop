import { useState } from 'react';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { ProductPhoto } from '@/components/ProductPhoto';
import { parsePhpToMinor } from '@/features/shopping/calculations';
import { useShop, type PhotoDraft } from '@/features/shopping/ShopContext';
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
  const [photo, setPhoto] = useState<PhotoDraft | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function pickImage(source: 'camera' | 'gallery') {
    if (preparing || saving || busy) return;
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert('Camera access needed', 'Enable camera permission in device settings, or choose an image from the gallery.');
          return;
        }
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'], allowsEditing: false, quality: 0.85, exif: false,
        selectionLimit: 1,
      };
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets.length) return;

      setPreparing(true);
      const asset = result.assets[0];
      // Keep a useful-resolution JPEG, omit EXIF/location and bound upload size.
      const context = ImageManipulator.manipulate(asset.uri, { maxWidth: 1280 });
      const rendered = await context.renderAsync();
      const saved = await rendered.saveAsync({
        format: SaveFormat.JPEG, compress: 0.67, base64: true,
      });
      context.release();
      rendered.release();

      if (!saved.base64) throw new Error('Could not prepare the selected photo');
      if (saved.base64.length * 0.75 > 5 * 1024 * 1024) {
        throw new Error('Photo is too large. Please select a smaller image.');
      }
      setPhoto({ uri: saved.uri, base64: saved.base64 });
    } catch (problem) {
      Alert.alert('Photo unavailable', problem instanceof Error ? problem.message : 'You can still add the product manually.');
    } finally {
      setPreparing(false);
    }
  }

  async function handleAdd() {
    if (preparing || saving || busy) return;
    const minor = parsePhpToMinor(price);
    if (!name.trim()) {
      Alert.alert('Product name required', 'Enter a product name before adding it.');
      return;
    }
    if (minor === null || minor <= 0) {
      Alert.alert('Invalid price', 'Enter the visible price in pesos. Do not guess prices from photographs.');
      return;
    }

    setSaving(true);
    try {
      await addItem({ name: name.trim(), category, unitPriceMinor: minor, photo });
      setName('');
      setPrice('');
      setPhoto(null);
      router.navigate('/cart');
    } catch (problem) {
      Alert.alert('Could not add item', problem instanceof Error ? problem.message : 'Please retry.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Text style={ui.kicker}>YOUR NEXT PRODUCT</Text>
      <Text style={ui.title}>Add a product</Text>
      <Text style={ui.subtitle}>Take a photo or choose from your gallery. Review the image and enter the correct details before saving.</Text>

      <Card>
        <SectionTitle>Product photo</SectionTitle>
        <View style={styles.photoStage}>
          {photo ? (
            <Image source={{ uri: photo.uri }} style={styles.preview} resizeMode="contain"
              accessibilityLabel="Selected product photo preview" />
          ) : (
            <View style={styles.emptyPhoto}>
              <ProductPhoto size={106} expandable={false} />
              <Text style={styles.previewHeading}>No photo selected</Text>
              <Text style={ui.subtitle}>Manual items use the Smart Shop illustration in your cart and History.</Text>
            </View>
          )}
        </View>
        <View style={styles.photoActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Take product photo"
            disabled={preparing || saving} onPress={() => { void pickImage('camera'); }}
            style={styles.photoButton}>
            <Text style={styles.photoButtonText}>📷  Camera</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Choose product photo from gallery"
            disabled={preparing || saving} onPress={() => { void pickImage('gallery'); }}
            style={styles.photoButton}>
            <Text style={styles.photoButtonText}>▣  Gallery</Text>
          </Pressable>
        </View>
        {photo && <Pressable accessibilityRole="button" accessibilityLabel="Remove selected photo"
          onPress={() => setPhoto(null)} style={{ alignSelf: 'center', padding: 8 }}>
          <Text style={{ color: colors.danger, fontWeight: '700' }}>Remove photo</Text>
        </Pressable>}
        {preparing && <Text style={ui.subtitle}>Preparing photo…</Text>}
        <Text style={ui.label}>Images are reviewed by you, not analyzed by AI yet. Photo uploads use private Supabase storage.</Text>
      </Card>

      <Card>
        <SectionTitle>Review item details</SectionTitle>
        {error && <Text style={{ color: colors.danger }}>{error}</Text>}
        <Text style={styles.fieldLabel}>Product name</Text>
        <TextInput accessibilityLabel="Product name" style={ui.input}
          placeholder="e.g. Fresh milk 1L" placeholderTextColor={colors.placeholder}
          value={name} onChangeText={setName} maxLength={100} />
        <Text style={styles.fieldLabel}>Unit price (₱)</Text>
        <TextInput accessibilityLabel="Unit price in Philippine pesos" style={ui.input}
          keyboardType="decimal-pad" placeholder="e.g. 110.50"
          placeholderTextColor={colors.placeholder} value={price} onChangeText={setPrice} />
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
        <PrimaryButton label={saving || busy ? 'Saving…' : 'Add to cart'}
          disabled={saving || busy || preparing || loading || Boolean(error)}
          onPress={() => { void handleAdd(); }} />
      </Card>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  photoStage: { minHeight: 220, borderRadius: 19, overflow: 'hidden', backgroundColor: colors.background,
    justifyContent: 'center', alignItems: 'center' },
  preview: { width: '100%', height: 240 },
  emptyPhoto: { alignItems: 'center', gap: 11, padding: 17 },
  previewHeading: { color: colors.ink, fontWeight: '800', fontSize: 15 },
  photoActions: { flexDirection: 'row', gap: 10 },
  photoButton: { flex: 1, borderColor: colors.border, borderWidth: 1,
    borderRadius: 14, minHeight: 48, backgroundColor: colors.surfaceMuted,
    alignItems: 'center', justifyContent: 'center' },
  photoButtonText: { color: colors.primaryDeep, fontWeight: '800', fontSize: 14 },
  fieldLabel: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: -5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 30, paddingVertical: 8, paddingHorizontal: 12,
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  selectedChip: { backgroundColor: colors.surfaceMuted, borderColor: colors.primary },
  chipText: { fontSize: 12, color: colors.muted, fontWeight: '700' },
  selectedText: { color: colors.primaryDeep },
});
