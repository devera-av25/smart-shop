import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandMark, Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { useAppTheme } from '@/theme-provider';
import { useAuth } from '@/features/auth/AuthContext';
import { type ThemePreference } from '@/theme';

const choices: { label: string; description: string; value: ThemePreference; icon: string }[] = [
  { label: 'Use device setting', description: 'Follow your phone appearance', value: 'system', icon: '◐' },
  { label: 'Light', description: 'Warm paper and evergreen', value: 'light', icon: '☼' },
  { label: 'Dark', description: 'Forest green and soft mint', value: 'dark', icon: '☾' },
];

export default function SettingsScreen() {
  const ui = useUI();
  const { colors, preference, setPreference } = useAppTheme();
  const { configured, session, signOut } = useAuth();
  return (
    <Screen>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
        <Text style={[styles.link, { color: colors.primary }]}>‹ Back</Text>
      </Pressable>
      <View style={styles.brandRow}>
        <BrandMark />
        <View>
          <Text style={ui.kicker}>YOUR SPACE</Text>
          <Text style={ui.title}>Appearance</Text>
        </View>
      </View>
      <Text style={ui.subtitle}>A calmer way to shop, in the light that suits you.</Text>
      <Card>
        <SectionTitle>Choose a theme</SectionTitle>
        {choices.map((choice) => {
          const selected = preference === choice.value;
          return (
            <Pressable key={choice.value} accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setPreference(choice.value)}
              style={[styles.option, {
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.surfaceMuted : colors.surface,
              }]}>
              <Text style={[styles.symbol, { color: colors.primaryDeep }]}>{choice.icon}</Text>
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: colors.ink }]}>{choice.label}</Text>
                <Text style={[styles.optionSubtitle, { color: colors.muted }]}>{choice.description}</Text>
              </View>
              <View style={[styles.radio, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : 'transparent' }]}>
                {selected && <Text style={{ color: colors.onPrimary, fontWeight: '900', fontSize: 12 }}>✓</Text>}
              </View>
            </Pressable>
          );
        })}
      </Card>
      {configured && session && <Card>
        <SectionTitle>Your account</SectionTitle>
        <Text style={[styles.optionSubtitle, { color: colors.muted }]}>{session.user.email}</Text>
        <PrimaryButton label="Sign out" secondary onPress={() => {
          void signOut().catch((problem: unknown) =>
            Alert.alert('Sign-out failed', problem instanceof Error ? problem.message : 'Please retry.'));
        }} />
      </Card>}
      <Text style={[styles.footer, { color: colors.muted }]}>
        Your theme preference stays on this device. {configured ? 'Shopping data is stored in your Supabase account.' : 'Shopping data uses demo storage until Supabase is configured.'}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { paddingTop: 3, paddingBottom: 2, alignSelf: 'flex-start' },
  link: { fontSize: 15, fontWeight: '800' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  option: { borderWidth: 1, borderRadius: 18, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 73 },
  symbol: { fontSize: 26, width: 35, textAlign: 'center' },
  optionContent: { flex: 1, gap: 4 },
  optionTitle: { fontSize: 15, fontWeight: '800' },
  optionSubtitle: { fontSize: 12 },
  radio: { width: 25, height: 25, borderRadius: 15, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  footer: { fontSize: 12, lineHeight: 19, textAlign: 'center' },
});
