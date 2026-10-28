import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import {
  AccessibilityInfo, ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppDialog, type DialogAction, type DialogConfig } from '@/components/AppDialog';
import { AppIcon } from '@/components/AppIcon';
import { PrimaryButton, useUI } from '@/components/ui';
import { ProductPhoto } from '@/components/ProductPhoto';
import { formatPhp, parsePhpToMinor } from '@/features/shopping/calculations';
import { getBudgetGuidance } from '@/features/shopping/budget-guidance';
import { analyzeProductPhoto } from '@/features/shopping/analyze-product';
import { SHOP_CATEGORIES, suggestCategory } from '@/features/shopping/category-suggestions';
import { findCartDuplicate, normalizeItemName } from '@/features/shopping/cart-duplicates';
import { useAuth } from '@/features/auth/AuthContext';
import {
  getRecentProducts, findExactRecentProduct, searchRecentProducts,
  rememberedProductDraft, type RememberedProduct,
} from '@/features/shopping/remembered-products';
import { useShop, type PhotoDraft } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

type PreviousImage = { key: string; path: string; ownerId: string };

export default function AddProductScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const {
    addItem, changeQuantity, cart, purchases, budgetMinor, spentMinor,
    estimatedMinor, currentTrip, loading, busy, error,
  } = useShop();

  const rememberedProducts = useMemo(() => getRecentProducts(purchases), [purchases]);
  const budget = getBudgetGuidance(budgetMinor, spentMinor, estimatedMinor);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [photo, setPhoto] = useState<PhotoDraft | null>(null);
  const [previousImage, setPreviousImage] = useState<PreviousImage | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [draftOwnerId, setDraftOwnerId] = useState(userId);
  const [allRecentOpen, setAllRecentOpen] = useState(false);
  const [imageExpanded, setImageExpanded] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanFailed, setScanFailed] = useState(false);
  const [needsPriceReview, setNeedsPriceReview] = useState(false);
  const [multipleProducts, setMultipleProducts] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogConfig | null>(null);
  const savingRef = useRef(false);
  const scanningRef = useRef(false);
  const pendingRecognition = useRef<{ selected: PhotoDraft; version: number } | null>(null);
  const preparationRef = useRef(false);
  const scanVersion = useRef(0);
  const edited = useRef({ name: false, category: false, price: false });

  const reusedImagePath = previousImage && previousImage.ownerId === userId &&
    previousImage.key === normalizeItemName(name) && !photo ? previousImage.path : null;
  const exactHistoryMatch = findExactRecentProduct(rememberedProducts, name);
  const historySuggestions = useMemo(
    () => searchRecentProducts(rememberedProducts, name), [rememberedProducts, name],
  );
  const draftMinor = parsePhpToMinor(price);
  const preview = getBudgetGuidance(budgetMinor, spentMinor, estimatedMinor, draftMinor);

  function resetDraft() {
    ++scanVersion.current;
    pendingRecognition.current = null;
    setPhoto(null);
    setPreviousImage(null);
    setName('');
    setPrice('');
    setCategory('Groceries');
    setScanFailed(false);
    setNeedsPriceReview(false);
    setMultipleProducts(false);
    setSaveError(null);
    setScanning(false);
    edited.current = { name: false, category: false, price: false };
  }

  // Clear both image and editable draft immediately when the signed-in owner changes.
  useEffect(() => {
    ++scanVersion.current;
    pendingRecognition.current = null;
    setWizardOpen(false);
    setDraftOwnerId(userId);
    setAllRecentOpen(false);
    setImageExpanded(false);
    setDialog(null);
    setPhoto(null);
    setPreviousImage(null);
    setName('');
    setPrice('');
    setCategory('Groceries');
    setScanFailed(false);
    setNeedsPriceReview(false);
    setMultipleProducts(false);
    setSaveError(null);
    setNotice(null);
    setScanning(false);
    edited.current = { name: false, category: false, price: false };
  }, [userId]);

  function showDialog(config: DialogConfig) {
    setDialog(config);
  }

  function cancelDialog() {
    const callback = dialog?.onDismiss;
    setDialog(null);
    callback?.();
  }

  function chooseDialogAction(action: DialogAction) {
    setDialog(null);
    action.onPress();
  }

  function closeWizard() {
    if (savingRef.current || busy || preparing) return;
    if (name.trim() || price.trim() || photo || previousImage) {
      showDialog({
        title: 'Discard this product?',
        message: 'The unsaved details and photo will be cleared.',
        actions: [
          { label: 'Keep editing', onPress: () => {}, kind: 'secondary' },
          { label: 'Discard', onPress: () => {
            resetDraft();
            setWizardOpen(false);
            setImageExpanded(false);
          }, kind: 'danger' },
        ],
      });
    } else {
      resetDraft();
      setWizardOpen(false);
    }
  }

  function startManual() {
    if (savingRef.current || preparing || busy) return;
    resetDraft();
    setDraftOwnerId(userId);
    setNotice(null);
    setWizardOpen(true);
  }

  async function recognize(selected: PhotoDraft, version: number) {
    // No duplicate provider calls, including after a dismissed/abandoned request.
    if (scanningRef.current) {
      // A canceled photo request may still be completing. Queue the newest
      // deliberate selection rather than issuing simultaneous paid scans.
      pendingRecognition.current = { selected, version };
      setScanning(true);
      setScanFailed(false);
      return;
    }
    scanningRef.current = true;
    setScanning(true);
    setScanFailed(false);
    try {
      const suggested = await analyzeProductPhoto(selected.base64);
      if (scanVersion.current !== version) return;
      if (!edited.current.name && suggested.productName) setName(suggested.productName);
      if (!edited.current.price && suggested.priceText) setPrice(suggested.priceText);
      if (!edited.current.category && !edited.current.name) setCategory(suggested.category);
      setMultipleProducts(suggested.multipleProducts);
      setNeedsPriceReview(!suggested.priceText);
      AccessibilityInfo.announceForAccessibility('Product ready to review');
    } catch {
      if (scanVersion.current !== version) return;
      setScanFailed(true);
      AccessibilityInfo.announceForAccessibility('Could not read photo. You can enter details manually.');
    } finally {
      scanningRef.current = false;
      if (scanVersion.current === version) setScanning(false);
      const queued = pendingRecognition.current;
      pendingRecognition.current = null;
      if (queued && scanVersion.current === queued.version) {
        void recognize(queued.selected, queued.version);
      }
    }
  }

  async function choosePhoto(source: 'camera' | 'gallery') {
    if (preparationRef.current || savingRef.current || busy || scanning) return;
    preparationRef.current = true;
    setPreparing(true);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          showDialog({
            title: 'Camera access needed',
            message: 'Allow camera access in device settings, or choose a photo from your gallery.',
            actions: [{ label: 'OK', onPress: () => {}, kind: 'primary' }],
          });
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'], allowsEditing: false, quality: 0.85,
        exif: false, selectionLimit: 1,
      };
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets.length) return;

      const context = ImageManipulator.manipulate(result.assets[0].uri, { maxWidth: 1280 });
      try {
        const rendered = await context.renderAsync();
        try {
          const saved = await rendered.saveAsync({
            format: SaveFormat.JPEG, compress: 0.67, base64: true,
          });
          if (!saved.base64 || saved.base64.length * 0.75 > 5 * 1024 * 1024) {
            throw new Error('This photo is too large. Try a smaller image.');
          }
          const selected = { uri: saved.uri, base64: saved.base64 };
          const version = ++scanVersion.current;
          setDraftOwnerId(userId);
          // Only replace an existing draft after the picker actually returned a photo.
          setName('');
          setPrice('');
          setCategory('Groceries');
          setPreviousImage(null);
          setPhoto(selected);
          setScanFailed(false);
          setNeedsPriceReview(false);
          setMultipleProducts(false);
          setSaveError(null);
          setNotice(null);
          setImageExpanded(false);
          edited.current = { name: false, category: false, price: false };
          setWizardOpen(true);
          void recognize(selected, version);
        } finally {
          rendered.release();
        }
      } finally {
        context.release();
      }
    } catch {
      showDialog({
        title: 'Photo unavailable',
        message: 'Choose another photo or enter the product details manually.',
        actions: [{ label: 'OK', onPress: () => {}, kind: 'primary' }],
      });
    } finally {
      preparationRef.current = false;
      setPreparing(false);
    }
  }

  function beginPhotoReplacement() {
    if (savingRef.current || scanning || preparing) return;
    showDialog({
      title: 'Change product photo',
      message: 'Choosing another photo will replace the current photo and its suggested details.',
      actions: [
        { label: 'Cancel', onPress: () => {}, kind: 'secondary' },
        { label: 'Camera', onPress: () => { void choosePhoto('camera'); } },
        { label: 'Gallery', onPress: () => { void choosePhoto('gallery'); }, kind: 'primary' },
      ],
    });
  }

  function removePhoto() {
    if (savingRef.current) return;
    ++scanVersion.current;
    pendingRecognition.current = null;
    setPhoto(null);
    setPreviousImage(null);
    setScanning(false);
    setScanFailed(false);
    setMultipleProducts(false);
    setImageExpanded(false);
    setNeedsPriceReview(false);
  }

  function onNameChanged(value: string) {
    edited.current.name = true;
    setName(value);
    setSaveError(null);
    if (previousImage && normalizeItemName(value) !== previousImage.key) setPreviousImage(null);
    if (!edited.current.category) {
      const previous = findExactRecentProduct(rememberedProducts, value);
      setCategory(previous?.category ?? suggestCategory(value) ?? 'Groceries');
    }
  }

  function applyRecent(product: RememberedProduct) {
    if (savingRef.current || preparing || busy) return;
    ++scanVersion.current;
    pendingRecognition.current = null;
    const draft = rememberedProductDraft(product);
    setDraftOwnerId(userId);
    edited.current = { name: true, price: false, category: true };
    setPhoto(null);
    setPreviousImage(product.imagePath && userId
      ? { key: product.key, path: product.imagePath, ownerId: userId } : null);
    setName(draft.name);
    setCategory(draft.category);
    setPrice(draft.priceText);
    setScanFailed(false);
    setNeedsPriceReview(false);
    setMultipleProducts(false);
    setSaveError(null);
    setNotice(null);
    setScanning(false);
    setAllRecentOpen(false);
    setWizardOpen(true);
    Keyboard.dismiss();
  }

  function chooseRecent(product: RememberedProduct) {
    if (savingRef.current || preparing || busy || scanning) return;
    if (wizardOpen && (name.trim() || price.trim() || photo || previousImage)) {
      showDialog({
        title: 'Replace unsaved product?',
        message: 'Your current draft will be replaced. Nothing in your cart will change.',
        actions: [
          { label: 'Keep editing', onPress: () => {}, kind: 'secondary' },
          { label: 'Use previous product', onPress: () => applyRecent(product), kind: 'primary' },
        ],
      });
    } else {
      applyRecent(product);
    }
  }

  function confirmPreviousPrice(product: RememberedProduct) {
    if (savingRef.current || scanning) return;
    showDialog({
      title: 'Use last price?',
      message: 'Last paid ' + formatPhp(product.lastPaidMinor) + ' on ' +
        new Date(product.lastBoughtAt).toLocaleDateString('en-PH') +
        '. Only use it if today’s shelf price is the same.',
      actions: [
        { label: 'Cancel', onPress: () => {}, kind: 'secondary' },
        { label: 'Price matches today', onPress: () => {
          edited.current.price = true;
          setPrice((product.lastPaidMinor / 100).toFixed(2));
        }, kind: 'primary' },
      ],
    });
  }

  function retryPhoto() {
    if (!photo || savingRef.current || scanning) return;
    showDialog({
      title: 'Try recognition again?',
      message: 'This uses another scan attempt. You can enter the details yourself instead.',
      actions: [
        { label: 'Enter manually', onPress: () => { setScanFailed(false); }, kind: 'secondary' },
        { label: 'Try again', onPress: () => {
          const version = ++scanVersion.current;
          edited.current = { name: Boolean(name.trim()), price: Boolean(price.trim()), category: false };
          void recognize(photo, version);
        }, kind: 'primary' },
      ],
    });
  }

  function clearAfterSuccess(message: string) {
    resetDraft();
    setWizardOpen(false);
    setNotice(message);
    Keyboard.dismiss();
  }

  function releaseSaveLock() {
    savingRef.current = false;
    setSaving(false);
  }

  function handleAdd() {
    if (savingRef.current || preparing || busy || loading || Boolean(error) || scanning) return;
    const productName = name.trim();
    const unitPriceMinor = parsePhpToMinor(price);
    if (!productName) { setSaveError('Enter the product name.'); return; }
    if (unitPriceMinor === null || unitPriceMinor <= 0) {
      setSaveError('Enter the current shelf price to continue.');
      return;
    }
    setSaveError(null);
    savingRef.current = true;
    setSaving(true);
    const draft = { name: productName, category, unitPriceMinor, photo, reusedImagePath };

    async function persist(existingId?: string) {
      try {
        if (existingId) {
          await changeQuantity(existingId, 1);
          clearAfterSuccess('Quantity updated');
        } else {
          await addItem(draft);
          clearAfterSuccess('Added to cart');
        }
      } catch {
        setSaveError('Could not save this item. Check your connection and try again.');
      } finally {
        releaseSaveLock();
      }
    }

    const duplicate = findCartDuplicate(cart, draft);
    if (duplicate?.kind === 'same-item') {
      showDialog({
        title: 'Already in cart',
        message: productName + ' · ' + formatPhp(duplicate.item.unitPriceMinor) +
          ' each. Increase quantity or keep a separate entry?',
        onDismiss: releaseSaveLock,
        actions: [
          { label: 'Cancel', onPress: releaseSaveLock, kind: 'secondary' },
          { label: 'Add separately', onPress: () => { void persist(); } },
          { label: 'Increase quantity', onPress: () => { void persist(duplicate.item.id); }, kind: 'primary' },
        ],
      });
      return;
    }
    if (duplicate?.kind === 'different-details') {
      showDialog({
        title: 'Different product details',
        message: 'Your cart contains this name with a different price or category. Keep the entries separate?',
        onDismiss: releaseSaveLock,
        actions: [
          { label: 'Cancel', onPress: releaseSaveLock, kind: 'secondary' },
          { label: 'Add separately', onPress: () => { void persist(); }, kind: 'primary' },
        ],
      });
      return;
    }
    void persist();
  }

  function showScanInfo() {
    showDialog({
      title: 'About photo scanning',
      message: 'When you choose a photo, a secure image-recognition service analyzes it to suggest details. Check the name and shelf price before saving. Your photo is stored with your item only when you add it to the cart.',
      actions: [{ label: 'Got it', onPress: () => {}, kind: 'primary' }],
    });
  }

  const imageTile = (size = 104) => (
    <View style={[styles.photoTile, { width: size, height: size }]}>
      {photo ? (
        <Pressable accessibilityRole="button" accessibilityLabel="View product photo"
          disabled={scanning} onPress={() => setImageExpanded(true)}>
          <Image source={{ uri: photo.uri }} style={{ width: size, height: size }} resizeMode="cover" />
        </Pressable>
      ) : reusedImagePath ? (
        <ProductPhoto imagePath={reusedImagePath} label={name || 'Previous product'}
          size={size} expandable />
      ) : (
        <View style={styles.photoPlaceholder}><Text style={styles.placeholderText}>No photo</Text></View>
      )}
      {scanning && photo && (
        <View accessibilityLabel="Reading product details" accessible
          style={styles.photoSpinnerOverlay}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.hub}>
        <View style={styles.hubHeader}>
          <View style={{ flex: 1 }}>
            <Text style={ui.kicker} numberOfLines={1}>{currentTrip?.label?.toUpperCase() || 'CURRENT SHOPPING TRIP'}</Text>
            <Text style={[ui.title, { fontSize: 29 }]}>Add product</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={'View cart, ' + cart.length + ' items'}
            onPress={() => router.navigate('/cart')}
            style={[styles.cartShortcut, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
            <AppIcon name="shopping-cart" size={18} color={colors.primaryDeep} />
            <Text style={styles.cartShortcutText}>{cart.length}</Text>
          </Pressable>
        </View>

        <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.summaryCell}>
            <Text style={ui.label}>In your cart</Text>
            <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>{formatPhp(estimatedMinor)}</Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryCell}>
            <Text style={ui.label}>After checkout</Text>
            <Text style={[styles.summaryValue, budget.status === 'over-budget' && { color: colors.danger }]}
              numberOfLines={1} adjustsFontSizeToFit>
              {budget.hasBudget ? formatPhp(budget.projectedRemainingMinor) : 'Set a budget'}
            </Text>
          </View>
        </View>
        {(budget.status === 'over-budget' || budget.status === 'near-limit' || budget.status === 'at-limit') && (
          <Text style={[styles.footnote, { color: budget.status === 'over-budget' ? colors.danger : colors.warning }]}>
            {budget.status === 'over-budget' ? 'Over budget by ' + formatPhp(budget.overByMinor) :
              budget.status === 'at-limit' ? 'Your budget is fully planned.' : 'You’re approaching your limit.'}
          </Text>
        )}
        {notice && (
          <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>{notice}</Text>
          </View>
        )}
        {error && <Text style={[styles.footnote, { color: colors.danger }]}>{error}</Text>}

        <Text style={styles.groupLabel}>Choose how to add</Text>
        <View style={styles.choiceRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Take a product photo"
            disabled={preparing || busy || loading}
            onPress={() => { void choosePhoto('camera'); }}
            style={[styles.choiceCard, { backgroundColor: colors.primary, opacity: preparing ? 0.55 : 1 }]}>
            <AppIcon name="camera" size={26} color={colors.onPrimary} />
            <Text style={[styles.choiceTitle, { color: colors.onPrimary }]}>Camera</Text>
            <Text style={[styles.choiceHint, { color: colors.onPrimary }]}>Take a photo</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Select a product from gallery"
            disabled={preparing || busy || loading}
            onPress={() => { void choosePhoto('gallery'); }}
            style={[styles.choiceCard, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
            <AppIcon name="images" size={26} color={colors.primaryDeep} />
            <Text style={styles.choiceTitle}>Gallery</Text>
            <Text style={styles.choiceHint}>Choose a photo</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Enter product details manually"
          disabled={preparing || busy || loading} onPress={startManual}
          style={[styles.manualAction, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <AppIcon name="pencil" size={20} color={colors.primaryDeep} />
            <Text style={{ color: colors.primaryDeep, fontSize: 15, fontWeight: '800' }}>Enter manually</Text>
          </View>
          <AppIcon name="chevron-right" size={21} color={colors.muted} />
        </Pressable>
        {preparing && <ActivityIndicator color={colors.primary} accessibilityLabel="Preparing photo" />}

        {rememberedProducts.length > 0 && (
          <View style={{ gap: 11 }}>
            <View style={styles.recentHeader}>
              <Text style={styles.groupLabel}>Buy again</Text>
              {rememberedProducts.length > 3 && (
                <Pressable accessibilityRole="button" accessibilityLabel="Show all previous products"
                  onPress={() => setAllRecentOpen(true)} style={styles.smallLink}>
                  <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>See all</Text>
                </Pressable>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentHorizontal}>
              {rememberedProducts.slice(0, 3).map((item) => (
                <Pressable key={item.key} accessibilityRole="button"
                  accessibilityLabel={'Buy again ' + item.name}
                  disabled={preparing || busy} onPress={() => chooseRecent(item)}
                  style={[styles.recentTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <ProductPhoto imagePath={item.imagePath} label={item.name} expandable={false} size={50} />
                  <Text numberOfLines={2} style={styles.recentName}>{item.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="About photo scanning"
          style={styles.scanInfo} onPress={showScanInfo}>
          <Text style={[styles.footnote, { color: colors.muted }]}>About photo scanning</Text>
        </Pressable>
      </ScrollView>

      <Modal visible={wizardOpen && draftOwnerId === userId} animationType="slide" transparent statusBarTranslucent
        onRequestClose={closeWizard}>
        <KeyboardAvoidingView style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.background }]}>
            <View style={[styles.wizardHeader, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={ui.kicker}>ADD TO YOUR CART</Text>
                <Text style={[styles.wizardTitle, { color: colors.ink }]}>Review product</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close product review"
                disabled={saving} onPress={closeWizard}
                style={[styles.closeButton, { backgroundColor: colors.surfaceMuted }]}>
                <AppIcon name="x" color={colors.primaryDeep} size={22} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.formContent}>
              <View style={[styles.photoRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {imageTile()}
                <View style={{ flex: 1, gap: 7 }}>
                  <Text style={[styles.photoHeading, { color: colors.ink }]}>
                    {photo || reusedImagePath ? 'Product photo' : 'Add a photo (optional)'}
                  </Text>
                  <View style={styles.photoButtons}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Change product photo"
                      disabled={saving || scanning || preparing} style={styles.inlineAction}
                      onPress={beginPhotoReplacement}>
                      <Text style={styles.inlineLink}>{photo || reusedImagePath ? 'Change' : 'Add photo'}</Text>
                    </Pressable>
                    {(photo || reusedImagePath) && (
                      <Pressable accessibilityRole="button" accessibilityLabel="Remove product photo"
                        disabled={saving} style={styles.inlineAction} onPress={removePhoto}>
                        <Text style={{ color: colors.danger, fontWeight: '800' }}>Remove</Text>
                      </Pressable>
                    )}
                  </View>
                  {scanning && (
                    <Pressable accessibilityRole="button" accessibilityLabel="Enter product details manually"
                      onPress={() => { ++scanVersion.current; setScanning(false); }}
                      style={styles.inlineAction}>
                      <Text style={styles.inlineLink}>Enter details myself</Text>
                    </Pressable>
                  )}
                  {scanFailed && (
                    <View style={{ gap: 5 }}>
                      <Text style={[styles.footnote, { color: colors.warning }]}>Couldn’t read this photo.</Text>
                      <Pressable accessibilityRole="button" accessibilityLabel="Try photo recognition again"
                        style={styles.inlineAction} onPress={retryPhoto}>
                        <Text style={styles.inlineLink}>Try again</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              </View>

              {multipleProducts && <Text style={[styles.footnote, { color: colors.warning }]}>
                Check that these details describe one item only.
              </Text>}
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Product name</Text>
                <TextInput accessibilityLabel="Product name" value={name}
                  onChangeText={onNameChanged} placeholder="e.g. Fresh milk 1L"
                  placeholderTextColor={colors.placeholder}
                  style={[styles.fieldInput, styles.productNameInput]}
                  multiline numberOfLines={2} textAlignVertical="top"
                  editable={!saving} maxLength={100} returnKeyType="done"
                  submitBehavior="blurAndSubmit" />
              </View>
              {historySuggestions.length > 0 && name.trim().length >= 2 && !exactHistoryMatch && (
                <View style={[styles.suggestions, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={styles.footnote}>Previously bought</Text>
                  {historySuggestions.map((item) => (
                    <Pressable key={item.key} accessibilityRole="button"
                      accessibilityLabel={'Use previous product ' + item.name}
                      style={styles.suggestionRow} onPress={() => chooseRecent(item)}>
                      <Text numberOfLines={1} style={{ color: colors.primaryDeep, fontWeight: '700' }}>
                        {item.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Current price (₱)</Text>
                <TextInput accessibilityLabel="Current shelf price in Philippine pesos"
                  value={price} onChangeText={(value) => {
                    edited.current.price = true;
                    setPrice(value);
                    setSaveError(null);
                  }}
                  placeholder="0.00" placeholderTextColor={colors.placeholder}
                  keyboardType="decimal-pad" editable={!saving} style={styles.fieldInput} />
                {exactHistoryMatch && (
                  <Pressable accessibilityRole="button" accessibilityLabel="Use last paid price after checking shelf"
                    style={styles.previousPrice} onPress={() => confirmPreviousPrice(exactHistoryMatch)}>
                    <Text style={styles.footnote}>Last paid {formatPhp(exactHistoryMatch.lastPaidMinor)}</Text>
                    <Text style={[styles.inlineLink, { fontSize: 12 }]}>Use if unchanged</Text>
                  </Pressable>
                )}
                {needsPriceReview && !price.trim() && (
                  <Text style={[styles.footnote, { color: colors.warning }]}>Enter the price shown on the shelf.</Text>
                )}
              </View>
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Category</Text>
                <View style={styles.categoryRow}>
                  {SHOP_CATEGORIES.map((item) => (
                    <Pressable key={item} accessibilityRole="button"
                      accessibilityState={{ selected: item === category }}
                      accessibilityLabel={'Category ' + item}
                      disabled={saving}
                      onPress={() => {
                        edited.current.category = true;
                        setCategory(item);
                      }}
                      style={[styles.categoryChip, {
                        backgroundColor: item === category ? colors.primary : colors.surface,
                        borderColor: item === category ? colors.primary : colors.border,
                      }]}>
                      <Text style={{
                        color: item === category ? colors.onPrimary : colors.muted,
                        fontWeight: '800', fontSize: 12,
                      }}>{item}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {draftMinor !== null && draftMinor > 0 && (
                <View style={[styles.budgetStrip, { backgroundColor: colors.surfaceMuted }]}>
                  <Text style={styles.footnote}>Cart after adding: {formatPhp(estimatedMinor + draftMinor)}</Text>
                  {preview.hasBudget && (
                    <Text style={[styles.budgetText, {
                      color: preview.previewStatus === 'over-budget' ? colors.danger : colors.primaryDeep,
                    }]}>
                      Remaining: {formatPhp(preview.previewRemainingMinor ?? 0)}
                    </Text>
                  )}
                  {preview.previewStatus === 'over-budget' && (
                    <Text style={[styles.footnote, { color: colors.danger }]}>
                      Over budget by {formatPhp(preview.previewOverByMinor ?? 0)}. You can still add.
                    </Text>
                  )}
                  {preview.previewStatus === 'near-limit' && (
                    <Text style={[styles.footnote, { color: colors.warning }]}>Approaching your budget limit.</Text>
                  )}
                </View>
              )}
              {saveError && (
                <Text accessibilityRole="alert" style={[styles.footnote, { color: colors.danger }]}>
                  {saveError}
                </Text>
              )}
            </ScrollView>
            <View style={[styles.wizardFooter, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
              <PrimaryButton label={saving ? 'Adding product…' : 'Add & scan next'}
                disabled={saving || busy || loading || preparing || scanning || Boolean(error)}
                onPress={handleAdd} />
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={allRecentOpen && draftOwnerId === userId} animationType="slide" transparent
        onRequestClose={() => setAllRecentOpen(false)}>
        <View style={styles.modalBackdrop}>
          <SafeAreaView edges={['bottom']} style={[styles.recentSheet, { backgroundColor: colors.background }]}>
            <View style={styles.wizardHeader}>
              <Text style={[styles.wizardTitle, { color: colors.ink }]}>Buy again</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close previous products"
                onPress={() => setAllRecentOpen(false)} style={styles.closeButton}>
                <Text style={styles.inlineLink}>Close</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ padding: 17, gap: 9 }}>
              {rememberedProducts.map((item) => (
                <Pressable key={item.key} accessibilityRole="button"
                  accessibilityLabel={'Review previous product ' + item.name}
                  style={[styles.previousRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => chooseRecent(item)}>
                  <ProductPhoto imagePath={item.imagePath} label={item.name} size={54} expandable={false} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.recentName}>{item.name}</Text>
                    <Text style={styles.footnote}>Last paid {formatPhp(item.lastPaidMinor)}</Text>
                  </View>
                  <Text style={styles.inlineLink}>Review</Text>
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      <Modal visible={imageExpanded && draftOwnerId === userId && Boolean(photo)} transparent animationType="fade"
        onRequestClose={() => setImageExpanded(false)}>
        <View style={styles.fullImageBackdrop}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close photo preview"
            onPress={() => setImageExpanded(false)} style={styles.fullImageClose}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Close</Text>
          </Pressable>
          {photo && <Image source={{ uri: photo.uri }} style={styles.fullImage} resizeMode="contain" />}
        </View>
      </Modal>
      <AppDialog value={dialog} onAction={chooseDialogAction} onDismiss={cancelDialog} />
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  hub: { padding: 16, paddingTop: 13, paddingBottom: 24, gap: 13 },
  hubHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cartShortcut: { flexDirection: 'row', gap: 7, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, minHeight: 46,
    justifyContent: 'center', alignItems: 'center' },
  cartShortcutText: { color: colors.primaryDeep, fontWeight: '800' },
  summary: { flexDirection: 'row', borderRadius: 19, borderWidth: 1, padding: 13, alignItems: 'center' },
  summaryCell: { flex: 1, gap: 4 },
  summaryDivider: { width: 1, height: 40, marginHorizontal: 12 },
  summaryValue: { fontSize: 19, fontWeight: '900', color: colors.ink, letterSpacing: -0.6 },
  notice: { padding: 10, borderRadius: 13 },
  footnote: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  groupLabel: { fontSize: 17, fontWeight: '900', color: colors.ink },
  choiceRow: { flexDirection: 'row', gap: 10 },
  choiceCard: { flex: 1, minHeight: 104, borderRadius: 17, padding: 14, justifyContent: 'center', gap: 6 },
  choiceTitle: { fontSize: 19, fontWeight: '900', color: colors.ink },
  choiceHint: { fontSize: 12, fontWeight: '600', color: colors.muted },
  manualAction: { borderRadius: 15, borderWidth: 1, minHeight: 54, paddingHorizontal: 15,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  recentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  smallLink: { padding: 10, minHeight: 44, justifyContent: 'center' },
  recentHorizontal: { gap: 9, paddingRight: 10 },
  recentTile: { width: 125, minHeight: 105, borderWidth: 1, borderRadius: 16, padding: 10,
    gap: 7, alignItems: 'flex-start' },
  recentName: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  scanInfo: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },

  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0B1C0D99' },
  sheet: { flex: 1, marginTop: 44, borderTopLeftRadius: 25, borderTopRightRadius: 25,
    overflow: 'hidden' },
  wizardHeader: { paddingHorizontal: 19, paddingTop: 15, paddingBottom: 12,
    flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  wizardTitle: { fontSize: 23, fontWeight: '900', letterSpacing: -0.5 },
  closeButton: { minHeight: 44, minWidth: 56, justifyContent: 'center', alignItems: 'center',
    borderRadius: 12, paddingHorizontal: 8 },
  formContent: { paddingHorizontal: 16, paddingTop: 13, paddingBottom: 22, gap: 13 },
  photoRow: { padding: 11, borderRadius: 17, borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', gap: 15 },
  photoTile: { borderRadius: 15, overflow: 'hidden', backgroundColor: colors.surfaceMuted },
  photoPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 7 },
  placeholderText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  photoSpinnerOverlay: { ...StyleSheet.absoluteFill, backgroundColor: '#06160C77',
    alignItems: 'center', justifyContent: 'center' },
  photoHeading: { fontWeight: '900', fontSize: 15 },
  photoButtons: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  inlineAction: { minHeight: 44, justifyContent: 'center', paddingRight: 10 },
  inlineLink: { fontWeight: '800', color: colors.primaryDeep, fontSize: 13 },
  fieldBlock: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '800', color: colors.ink },
  fieldInput: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 13, paddingHorizontal: 13, paddingVertical: 10,
    fontSize: 16, minHeight: 48, color: colors.ink },
  // Long recognized product names must remain readable rather than starting
  // mid-word in a horizontally scrolled single-line TextInput.
  productNameInput: { minHeight: 66, maxHeight: 102, lineHeight: 22 },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  categoryChip: { borderWidth: 1, borderRadius: 24, paddingHorizontal: 12, minHeight: 42,
    alignItems: 'center', justifyContent: 'center' },
  previousPrice: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    minHeight: 44, paddingHorizontal: 4 },
  suggestions: { padding: 10, gap: 4, borderRadius: 12, borderWidth: 1 },
  suggestionRow: { minHeight: 43, justifyContent: 'center' },
  budgetStrip: { borderRadius: 14, padding: 12, gap: 4 },
  budgetText: { fontSize: 14, fontWeight: '900' },
  wizardFooter: { borderTopWidth: 1, paddingHorizontal: 18, paddingVertical: 11 },
  recentSheet: { maxHeight: '72%', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    overflow: 'hidden' },
  previousRow: { flexDirection: 'row', padding: 9, gap: 12, minHeight: 70,
    alignItems: 'center', borderWidth: 1, borderRadius: 15 },
  fullImageBackdrop: { flex: 1, backgroundColor: '#06120DF0', justifyContent: 'center', padding: 18 },
  fullImageClose: { position: 'absolute', top: 55, right: 20, padding: 14, zIndex: 2 },
  fullImage: { width: '100%', height: '80%' },
});
