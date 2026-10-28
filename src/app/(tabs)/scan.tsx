import { useRef, useState } from 'react';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert, Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { ProductPhoto } from '@/components/ProductPhoto';
import { formatPhp, parsePhpToMinor, remainingMinor } from '@/features/shopping/calculations';
import { analyzeProductPhoto, type ScanSuggestion } from '@/features/shopping/analyze-product';
import { SHOP_CATEGORIES, suggestCategory } from '@/features/shopping/category-suggestions';
import { findCartDuplicate } from '@/features/shopping/cart-duplicates';
import { useShop, type PhotoDraft } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

const categories = SHOP_CATEGORIES;

export default function AddProductScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { addItem, changeQuantity, cart, budgetMinor, spentMinor, estimatedMinor, loading, busy, error } = useShop();
  const projectedRemaining = remainingMinor(budgetMinor, spentMinor, estimatedMinor);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [photo, setPhoto] = useState<PhotoDraft | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const screenRef = useRef<ScrollViewInstance>(null); // Prevent two rapid taps from creating duplicate cart entries.
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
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
    setSavedNotice(null);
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

      setSavedNotice(null);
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

  function clearSavedDraft(message: string) {
    ++scanVersion.current; // Ignore an in-flight AI result from the previous product.
    setName('');
    setPrice('');
    setPhoto(null);
    setSuggestion(null);
    setScanMessage(null);
    userEdited.current = { name: false, price: false, category: false };
    setCategory('Groceries');
    setSavedNotice(message);
    Keyboard.dismiss();
    screenRef.current?.scrollTo({ y: 0, animated: true });
    // Deliberately stay on Add to continue scanning.
  }

  function releaseSaveLock() {
    savingRef.current = false;
    setSaving(false);
  }

  function handleAdd() {
    if (preparing || savingRef.current || busy || loading || Boolean(error) || scanning || scanActive.current) return;

    const productName = name.trim();
    const unitPriceMinor = parsePhpToMinor(price);
    if (!productName) {
      Alert.alert('Product name required', 'Enter a product name before adding it.');
      return;
    }
    if (unitPriceMinor === null || unitPriceMinor <= 0) {
      Alert.alert('Invalid price', 'Enter the visible price in pesos. Do not guess prices from photographs.');
      return;
    }

    // Lock immediately, including while the user decides what to do with a duplicate.
    // This prevents a double tap from opening two prompts or creating two entries.
    savingRef.current = true;
    setSaving(true);
    const draft = { name: productName, category, unitPriceMinor, photo };

    async function persist(existingId?: string) {
      try {
        if (existingId) {
          // Keep the existing photo, category and price. Only the quantity changes.
          // New image is not uploaded unnecessarily.
          await changeQuantity(existingId, 1);
          clearSavedDraft(productName + ': quantity increased by 1');
        } else {
          await addItem(draft);
          clearSavedDraft(productName + ' added to cart');
        }
      } catch (problem) {
        // Keep the draft, image and user edits intact on failure.
        Alert.alert('Could not update cart', problem instanceof Error ? problem.message : 'Please retry.');
      } finally {
        releaseSaveLock();
      }
    }

    const duplicate = findCartDuplicate(cart, draft);
    if (duplicate?.kind === 'same-item') {
      const item = duplicate.item;
      Alert.alert(
        'Already in your cart',
        item.name + ' is already in the cart at ' + formatPhp(item.unitPriceMinor) +
          ' each (quantity ' + item.quantity + '). Increase quantity, or keep a separate entry?' +
          (photo ? ' Increasing quantity keeps the existing item photo.' : ''),
        [
          { text: 'Cancel', style: 'cancel', onPress: releaseSaveLock },
          { text: 'Add separately', onPress: () => { void persist(); } },
          { text: 'Increase quantity', onPress: () => { void persist(item.id); } },
        ],
        { cancelable: false },
      );
      return;
    }

    if (duplicate?.kind === 'different-details') {
      const previous = duplicate.item;
      const difference = [
        duplicate.priceChanged ? 'price (' + formatPhp(previous.unitPriceMinor) + ' vs ' + formatPhp(unitPriceMinor) + ')' : null,
        duplicate.categoryChanged ? 'category (' + previous.category + ' vs ' + category + ')' : null,
      ].filter(Boolean).join(' and ');
      Alert.alert(
        'Similar item, different details',
        'Your cart already has "' + previous.name + '", but the ' + difference +
          ' differs. Add this as a separate item to preserve its actual price and category.',
        [
          { text: 'Cancel', style: 'cancel', onPress: releaseSaveLock },
          { text: 'Add separately', onPress: () => { void persist(); } },
        ],
        { cancelable: false },
      );
      return;
    }

    void persist();
  }

  return (
    <Screen scrollRef={screenRef}>
      <Text style={ui.kicker}>YOUR NEXT PRODUCT</Text>
      <Text style={ui.title}>Add a product</Text>
      <Text style={ui.subtitle}>Shop continuously: scan or enter one product, save it, then add the next. DeepSeek suggests a name, visible price and category for review.</Text>

      <View style={[styles.tripSummary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={ui.label}>CURRENT TRIP · {cart.length} {cart.length === 1 ? 'item' : 'items'}</Text>
          <Text style={[styles.tripTotal, { color: colors.ink }]}>{formatPhp(estimatedMinor)} in cart</Text>
          <Text style={{ color: projectedRemaining < 0 ? colors.danger : colors.muted, fontSize: 12 }}>
            Projected remaining: {formatPhp(projectedRemaining)}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="View shopping cart"
          onPress={() => router.navigate('/cart')} style={[styles.cartLink, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>View cart ↗</Text>
        </Pressable>
      </View>
      {savedNotice && (
        <View accessibilityRole="alert" style={[styles.savedBanner, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
          <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>✓ {savedNotice}</Text>
          <Text style={ui.label}>Ready for your next product. Scan or enter another item below.</Text>
        </View>
      )}
      <Card>
        <SectionTitle>Product photo</SectionTitle>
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
        {photo && <Pressable accessibilityRole="button" accessibilityLabel="Remove selected photo"
          disabled={scanning} onPress={() => {
            ++scanVersion.current;
            setSavedNotice(null);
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
          value={name} onChangeText={onNameChanged} maxLength={100} editable={!saving} />
        <Text style={styles.fieldLabel}>Unit price (₱)</Text>
        <TextInput accessibilityLabel="Unit price in Philippine pesos" style={ui.input}
          keyboardType="decimal-pad" placeholder="e.g. 110.50"
          placeholderTextColor={colors.placeholder} value={price} editable={!saving} onChangeText={(value) => {
            userEdited.current.price = true;
            setSavedNotice(null);
            setPrice(value);
          }} />
        <Text style={styles.fieldLabel}>Category</Text>
        <View style={styles.chips}>
          {categories.map((candidate) => (
            <Pressable key={candidate} accessibilityRole="button"
              accessibilityState={{ selected: candidate === category }}
              disabled={saving}
              onPress={() => {
                userEdited.current.category = true;
                setSavedNotice(null);
                setCategory(candidate);
              }}
              style={[styles.chip, candidate === category && styles.selectedChip]}>
              <Text style={[styles.chipText, candidate === category && styles.selectedText]}>{candidate}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={ui.label}>Quantity defaults to 1. You can change it in your cart.</Text>
        <PrimaryButton label={saving || busy ? 'Saving…' : 'Add & scan next'}
          disabled={saving || busy || preparing || loading || scanning || Boolean(error)}
          onPress={() => { void handleAdd(); }} />
        <Text style={ui.label}>Saves and stays on Add. If the item is already in Cart, choose Increase quantity or Add separately. Different prices stay separate.</Text>
      </Card>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  tripSummary: { borderRadius: 19, borderWidth: 1, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tripTotal: { fontWeight: '900', fontSize: 18 },
  cartLink: { paddingHorizontal: 12, paddingVertical: 11, borderRadius: 12 },
  savedBanner: { borderRadius: 16, borderWidth: 1, padding: 13, gap: 4 },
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
