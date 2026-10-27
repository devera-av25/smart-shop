import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/theme';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function PrimaryButton({
  label, onPress, secondary = false, disabled = false,
}: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary ? styles.buttonSecondary : styles.buttonPrimary,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={secondary ? styles.buttonTextSecondary : styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ fraction, danger = false }: { fraction: number; danger?: boolean }) {
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, {
        width: ((Math.min(1, Math.max(0, fraction)) * 100) + '%') as `${number}%`,
        backgroundColor: danger ? colors.danger : colors.primary,
      }]} />
    </View>
  );
}

export const ui = StyleSheet.create({
  kicker: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: colors.ink, fontSize: 30, fontWeight: '800', letterSpacing: -1 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  label: { color: colors.muted, fontSize: 13 },
  value: { color: colors.ink, fontWeight: '800', fontSize: 24 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  input: {
    backgroundColor: '#fff', borderColor: colors.border, borderWidth: 1,
    borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12,
    color: colors.ink, fontSize: 16,
  },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 18, paddingBottom: 40, gap: 18 },
  card: {
    backgroundColor: colors.surface, borderRadius: 20, padding: 18,
    borderWidth: 1, borderColor: colors.border, gap: 12,
  },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: colors.ink },
  button: {
    minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonSecondary: { backgroundColor: colors.surfaceMuted },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  buttonTextSecondary: { color: colors.primaryDeep, fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  progressTrack: { backgroundColor: colors.track, height: 11, borderRadius: 8, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 8 },
});
