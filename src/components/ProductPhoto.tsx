import { useEffect, useState } from 'react';
import { AppState, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/theme-provider';
import { supabase } from '@/lib/supabase';

type Props = {
  imagePath?: string | null;
  localUri?: string | null;
  size?: number;
  expandable?: boolean;
  label?: string;
};

export function ProductPhoto({ imagePath, localUri, size = 68, expandable = true, label = 'Product' }: Props) {
  const { colors } = useAppTheme();
  const [signedUri, setSignedUri] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const client = supabase;
    if (!imagePath || !client) {
      setSignedUri(null);
      return () => { active = false; };
    }

    async function refreshSignedUrl() {
      const result = await client!.storage.from('product-photos').createSignedUrl(imagePath!, 60 * 60);
      if (active) setSignedUri(result.error ? null : result.data.signedUrl);
    }
    void refreshSignedUrl();

    // Renew ephemeral URLs when the app is foregrounded after a long shopping session.
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshSignedUrl();
    });
    return () => { active = false; listener.remove(); };
  }, [imagePath]);

  const uri = localUri || signedUri;
  const visual = uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 17 }}
      resizeMode="cover" accessibilityLabel={label + ' photo'} />
  ) : (
    <View style={[styles.placeholder, { width: size, height: size,
      backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
      <View style={[styles.bag, { width: size * 0.39, height: size * 0.34,
        borderColor: colors.primaryDeep, borderWidth: Math.max(2, size * 0.03) }]}>
        <View style={[styles.handle, { width: size * 0.17, height: size * 0.14,
          borderColor: colors.primaryDeep, borderWidth: Math.max(2, size * 0.028) }]} />
      </View>
      <View style={[styles.dot, { backgroundColor: colors.primary }]} />
    </View>
  );

  return (
    <>
      {uri && expandable ? (
        <Pressable accessibilityRole="button" accessibilityLabel={'View ' + label + ' image'}
          onPress={() => setOpen(true)}>{visual}</Pressable>
      ) : visual}
      <Modal visible={open && Boolean(uri)} transparent animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <Pressable onPress={() => setOpen(false)} accessibilityRole="button"
            accessibilityLabel="Close product image" style={styles.close}>
            <Text style={styles.closeText}>Close ✕</Text>
          </Pressable>
          {uri && <Image source={{ uri }} style={styles.fullImage} resizeMode="contain" />}
          <Text style={styles.caption}>{label}</Text>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  placeholder: { borderRadius: 17, borderWidth: 1, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  bag: { borderRadius: 5, position: 'relative' },
  handle: { position: 'absolute', alignSelf: 'center', top: '-45%', borderBottomWidth: 0,
    borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  dot: { width: 5, height: 5, borderRadius: 3, position: 'absolute', right: 12, bottom: 12 },
  overlay: { flex: 1, backgroundColor: '#0C1410EF', padding: 18, justifyContent: 'center' },
  close: { position: 'absolute', right: 20, top: 64, zIndex: 2, padding: 12 },
  closeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  fullImage: { width: '100%', height: '70%' },
  caption: { textAlign: 'center', color: '#FFFFFF', fontSize: 14, paddingTop: 15 },
});
