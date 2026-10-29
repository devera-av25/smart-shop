import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppDialog, type DialogAction, type DialogConfig } from '@/components/AppDialog';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { BrandMark, Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { useAppTheme } from '@/theme-provider';
import { useAuth } from '@/features/auth/AuthContext';
import { type ThemePreference } from '@/theme';

const choices: { label: string; description: string; value: ThemePreference; icon: AppIconName }[] = [
  { label: 'Use device setting', description: 'Follow your phone appearance', value: 'system', icon: 'smartphone' },
  { label: 'Light', description: 'Bright and clear', value: 'light', icon: 'sun' },
  { label: 'Dark', description: 'Easy on the eyes', value: 'dark', icon: 'moon' },
];

export default function SettingsScreen() {
  const ui = useUI();
  const { colors, preference, setPreference } = useAppTheme();
  const { configured, session, signOut } = useAuth();
  const [dialog, setDialog] = useState<DialogConfig | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  function dismiss() {
    const handler = dialog?.onDismiss;
    setDialog(null);
    handler?.();
  }

  function runAction(action: DialogAction) {
    setDialog(null);
    action.onPress();
  }

  async function performSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      setDialog({
        title: 'Could not sign out',
        message: 'Your session is still active. Please try again.',
        actions: [{ label: 'OK', kind: 'primary', onPress: () => {} }],
      });
    } finally {
      setSigningOut(false);
    }
  }

  function confirmSignOut() {
    setDialog({
      title: 'Sign out?',
      message: 'Your saved shopping data stays in your account and will be here when you sign in again.',
      actions: [
        { label: 'Cancel', kind: 'secondary', onPress: () => {} },
        { label: 'Sign out', kind: 'danger', onPress: () => { void performSignOut(); } },
      ],
    });
  }

  return (
    <Screen>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to Home"
        onPress={() => router.back()} style={styles.back}>
        <AppIcon name="arrow-left" color={colors.primary} size={20} />
        <Text style={[styles.link, { color: colors.primary }]}>Back</Text>
      </Pressable>
      <View style={styles.brandRow}>
        <BrandMark compact />
        <View>
          <Text style={ui.kicker}>PREFERENCES</Text>
          <Text style={ui.title}>Settings</Text>
        </View>
      </View>
      <Card>
        <SectionTitle>Appearance</SectionTitle>
        {choices.map((choice) => {
          const selected = preference === choice.value;
          return (
            <Pressable key={choice.value} accessibilityRole="radio"
              accessibilityLabel={choice.label} accessibilityState={{ checked: selected }}
              onPress={() => setPreference(choice.value)}
              style={[styles.option, {
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.surfaceMuted : colors.surface,
              }]}>
              <AppIcon name={choice.icon} color={colors.primaryDeep} size={22} />
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: colors.ink }]}>{choice.label}</Text>
                <Text style={[styles.optionSubtitle, { color: colors.muted }]}>{choice.description}</Text>
              </View>
              <View style={[styles.radio, {
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.primary : 'transparent',
              }]}>
                {selected && <AppIcon name="check" color={colors.onPrimary} size={15} />}
              </View>
            </Pressable>
          );
        })}
      </Card>
      {configured && session && (
        <Card>
          <SectionTitle>Account</SectionTitle>
          <Text style={[styles.optionSubtitle, { color: colors.muted }]}>{session.user.email}</Text>
          <PrimaryButton label={signingOut ? 'Signing out…' : 'Sign out'}
            disabled={signingOut} secondary onPress={confirmSignOut} />
        </Card>
      )}
      <Text style={[styles.footer, { color: colors.muted }]}>
        Your appearance preference stays on this device. Shopping records are linked to your signed-in account.
      </Text>
      <AppDialog value={dialog} onAction={runAction} onDismiss={dismiss} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start' },
  link: { fontSize: 14, fontWeight: '800' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  option: { borderWidth: 1, borderRadius: 15, padding: 11, flexDirection: 'row', alignItems: 'center',
    gap: 12, minHeight: 60 },
  optionContent: { flex: 1, gap: 3 },
  optionTitle: { fontSize: 14, fontWeight: '800' },
  optionSubtitle: { fontSize: 12 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2,
    justifyContent: 'center', alignItems: 'center' },
  footer: { fontSize: 12, lineHeight: 18 },
});
