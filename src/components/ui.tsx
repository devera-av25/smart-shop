import { useMemo, type ReactNode, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

function createUI(colors: Palette) {
  return StyleSheet.create({
    kicker: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
    title: { color: colors.ink, fontSize: 32, fontWeight: '900', letterSpacing: -1.1, lineHeight: 39 },
    subtitle: { color: colors.muted, fontSize: 14, lineHeight: 22 },
    label: { color: colors.muted, fontSize: 13 },
    value: { color: colors.ink, fontWeight: '900', fontSize: 24 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
    input: {
      backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
      borderRadius: 16, paddingHorizontal: 15, paddingVertical: 13,
      color: colors.ink, fontSize: 16,
    },
  });
}

export function useUI() {
  const { colors } = useAppTheme();
  return useMemo(() => createUI(colors), [colors]);
}

export function Screen({ children, scrollRef }: { children: ReactNode; scrollRef?: Ref<ScrollViewInstance> }) {
  const { colors } = useAppTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const { colors } = useAppTheme();
  return <Text style={[styles.sectionTitle, { color: colors.ink }]}>{children}</Text>;
}

export function BrandMark({ compact = false }: { compact?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.mark, {
      backgroundColor: colors.accent,
      width: compact ? 34 : 45, height: compact ? 34 : 45,
      borderTopLeftRadius: compact ? 12 : 16, borderTopRightRadius: 7,
      borderBottomLeftRadius: 7, borderBottomRightRadius: compact ? 12 : 16,
    }]}>
      <Text style={[styles.markText, { color: '#163326', fontSize: compact ? 19 : 25 }]}>S</Text>
      <View style={styles.markDot} />
    </View>
  );
}

export function PrimaryButton({
  label, onPress, secondary = false, disabled = false,
}: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: secondary ? colors.surfaceMuted : colors.primary },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, { color: secondary ? colors.primaryDeep : colors.onPrimary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ProgressBar({
  fraction, danger = false, onHero = false,
}: { fraction: number; danger?: boolean; onHero?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.progressTrack, { backgroundColor: onHero ? '#496554' : colors.track }]}>
      <View style={[styles.progressFill, {
        width: ((Math.min(1, Math.max(0, fraction)) * 100) + '%') as `${number}%`,
        backgroundColor: danger ? colors.danger : (onHero ? colors.accent : colors.primary),
      }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 21, paddingTop: 20, paddingBottom: 48, gap: 18 },
  card: {
    borderRadius: 24, padding: 19, borderWidth: 1, gap: 13,
  },
  sectionTitle: { fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  button: {
    minHeight: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonText: { fontSize: 15, fontWeight: '900', letterSpacing: 0.1 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  progressTrack: { height: 11, borderRadius: 8, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 8 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  markText: { fontWeight: '900', letterSpacing: -3, paddingRight: 3 },
  markDot: { position: 'absolute', backgroundColor: '#163326', width: 4, height: 4, bottom: 8, right: 9, borderRadius: 2 },
});
