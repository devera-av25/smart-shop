import { useRef, useState } from 'react';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { ProductPhoto } from '@/components/ProductPhoto';
import { parsePhpToMinor } from '@/features/shopping/calculations';
import { analyzeProductPhoto, type ScanSuggestion } from '@/features/shopping/analyze-product';
import { SHOP_CATEGORIES, suggestCategory } from '@/features/shopping/category-suggestions';
import { useShop, type PhotoDraft } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

const categories = SHOP_CATEGORIES;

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
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<ScanSuggestion | null>(null);
  const scanVersion = useRef(0);
  const scanActive = useRef(false);
  const userEdited = useRef({ name: false, price: false, category: false });

  async function analyzePhoto(photoToAnalyze: PhotoDraft, version: number) {
    if (scanActive.current) return; // Avoid duplicate billable provider calls.
    scanActive.current = true;
    setScanning(true);
    setScanMessage('Recognizing product, price and category…');
    try {
      const detected = await analyzeProductPhoto(photoToAnalyze.base64);
      if (scanVersion.current !== version) return;
      setSuggestion(detected);
      if (!userEdited.current.name && detected.productName) setName(detected.productName);
      if (!userEdited.current.price && detected.priceText) setPrice(detected.priceText);
      if (!userEdited.current.category && !userEdited.current.name) setCategory(detected.category);
      const priceStatus = detected.priceText
        ? 'Check that the suggested unit price matches the photo.'
        : 'No reliable unit price detected. Enter the actual shelf price before saving.';
      setScanMessage((detected.multipleProducts
        ? 'Several products detected. Choose one item and confirm its details. '
        : '') + priceStatus + (detected.note ? ' ' + detected.note : ''));
    } catch (problem) {
      if (scanVersion.current !== version) return;
      setScanMessage(problem instanceof Error ? problem.message : 'AI unavailable. Manual entry is ready.');
    } finally {
      scanActive.current = false;
      if (scanVersion.current === version) setScanning(false);
    }
  }

  function onNameChanged(value: string) {
    userEdited.current.name = true;
    setName(value);
    if (!userEdited.current.category) {
      setCategory(suggestCategory(value) ?? 'Groceries');
    }
  }


  async function pickImage(source: 'camera' | 'gallery') {
    if (preparing || saving || busy || scanning || scanActive.current) return;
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
      const selected = { uri: saved.uri, base64: saved.base64 };
      const version = ++scanVersion.current;
      userEdited.current = { name: false, price: false, category: false };
      setName('');
      setPrice('');
      setCategory('Groceries');
      setSuggestion(null);
      setPhoto(selected);
      // Recognition starts automatically; it never saves the item or purchases anything.
      void analyzePhoto(selected, version);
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
      ++scanVersion.current; // Ignore an in-flight AI response after saving.
      await addItem({ name: name.trim(), category, unitPriceMinor: minor, photo });
      setName('');
      setPrice('');
      setPhoto(null);
      setSuggestion(null);
      setScanMessage(null);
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
      <Text style={ui.subtitle}>Take a photo or choose one from your gallery. AI suggests a product name, visible price and category; you confirm every detail before adding.</Text>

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
        <Text style={ui.label}>When DeepSeek recognition is enabled, selecting a photo automatically sends a compressed copy to DeepSeek's API. You can always add without a photo.</Text>
        <View style={styles.photoActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Take product photo"
            disabled={preparing || saving || scanning} onPress={() => { void pickImage('camera'); }}
            style={styles.photoButton}>
            <Text style={styles.photoButtonText}>📷  Camera</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Choose product photo from gallery"
            disabled={preparing || saving || scanning} onPress={() => { void pickImage('gallery'); }}
            style={styles.photoButton}>
            <Text style={styles.photoButtonText}>▣  Gallery</Text>
          </Pressable>
        </View>
        {photo && <Pressable accessibilityRole="button" accessibilityLabel="Remove selected photo"
          disabled={scanning} onPress={() => {
            ++scanVersion.current;
            setPhoto(null);
            setSuggestion(null);
            setScanning(false);
            setScanMessage(null);
          }} style={{ alignSelf: 'center', padding: 8 }}>
          <Text style={{ color: colors.danger, fontWeight: '700' }}>Remove photo</Text>
        </Pressable>}
        {preparing && <Text style={ui.subtitle}>Preparing photo…</Text>}
        {photo && <View style={[styles.scanFeedback, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>
            {scanning ? '✦ DeepSeek is reading your photo…' : (suggestion ? '✦ AI suggestions ready' : '✦ AI-assisted review')}
          </Text>
          {scanMessage && <Text style={ui.subtitle}>{scanMessage}</Text>}
          {suggestion && <>
            <Text style={{ color: colors.primaryDeep, fontWeight: '700' }}>
              Name: {suggestion.productName ? 'detected' : 'not detected'} · Price: {suggestion.priceText ? 'detected' : 'not found'} · Category: suggested
            </Text>
            <Text style={ui.label}>Confidence: {suggestion.confidence} · Category: {suggestion.category}
              {suggestion.unlimitedScans ? ' · Unlimited AI scans (development)' :
                suggestion.remainingToday !== null ? ' · ' + suggestion.remainingToday + ' AI scans left today' : ''}
            </Text>
          </>}
          {!scanning && <Pressable accessibilityRole="button" accessibilityLabel="Re-analyze product photo"
            disabled={preparing || saving} onPress={() => {
              void analyzePhoto(photo, scanVersion.current);
            }} style={styles.retry}>
            <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>↻ Recognize again (uses 1 AI attempt)</Text>
          </Pressable>}
        </View>}
        <Text style={ui.label}>DeepSeek recognition requires a configured API key and may incur usage charges. It sends the selected photo to DeepSeek. You always approve product details. Photos are only saved to private Supabase Storage when added to cart.</Text>
      </Card>

      <Card>
        <SectionTitle>Review item details</SectionTitle>
        <Text style={ui.label}>AI results are suggestions, not confirmed prices or categories. Edit anything before saving.</Text>
        {error && <Text style={{ color: colors.danger }}>{error}</Text>}
        <Text style={styles.fieldLabel}>Product name</Text>
        <TextInput accessibilityLabel="Product name" style={ui.input}
          placeholder="e.g. Fresh milk 1L" placeholderTextColor={colors.placeholder}
          value={name} onChangeText={onNameChanged} maxLength={100} />
        <Text style={styles.fieldLabel}>Unit price (₱)</Text>
        <TextInput accessibilityLabel="Unit price in Philippine pesos" style={ui.input}
          keyboardType="decimal-pad" placeholder="e.g. 110.50"
          placeholderTextColor={colors.placeholder} value={price} onChangeText={(value) => {
            userEdited.current.price = true;
            setPrice(value);
          }} />
        <Text style={styles.fieldLabel}>Category</Text>
        <View style={styles.chips}>
          {categories.map((candidate) => (
            <Pressable key={candidate} accessibilityRole="button"
              accessibilityState={{ selected: candidate === category }}
              onPress={() => {
                userEdited.current.category = true;
                setCategory(candidate);
              }}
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
  scanFeedback: { borderRadius: 16, padding: 13, gap: 8 },
  retry: { paddingVertical: 7, alignSelf: 'flex-start' },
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
