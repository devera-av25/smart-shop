import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/theme-provider';

export type DialogAction = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
};

export type DialogConfig = {
  title: string;
  message: string;
  actions: DialogAction[];
  onDismiss?: () => void;
};

/** Shared, theme-aware confirmation surface. More screens migrate in Phase B. */
export function AppDialog({
  value, onAction, onDismiss,
}: {
  value: DialogConfig | null;
  onAction: (action: DialogAction) => void;
  onDismiss: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Modal visible={Boolean(value)} transparent animationType="fade"
      statusBarTranslucent onRequestClose={onDismiss}>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Dismiss dialog"
          onPress={onDismiss} />
        {value && (
          <View accessibilityViewIsModal style={[styles.dialog, {
            backgroundColor: colors.surface, borderColor: colors.border,
          }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
              {value.title}
            </Text>
            <Text style={[styles.message, { color: colors.muted }]}>{value.message}</Text>
            {value.actions.map((action, index) => {
              const prominent = action.kind === 'primary' || (!action.kind && index === value.actions.length - 1);
              return (
                <Pressable key={action.label + index} accessibilityRole="button"
                  accessibilityLabel={action.label} onPress={() => onAction(action)}
                  style={[styles.action, {
                    backgroundColor: prominent ? colors.primary : colors.surfaceMuted,
                    borderColor: action.kind === 'danger' ? colors.danger : 'transparent',
                    borderWidth: action.kind === 'danger' ? 1 : 0,
                  }]}>
                  <Text style={[styles.actionText, {
                    color: action.kind === 'danger' ? colors.danger :
                      prominent ? colors.onPrimary : colors.primaryDeep,
                  }]}>{action.label}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: '#07140BC4', justifyContent: 'center',
    paddingHorizontal: 24, paddingVertical: 32 },
  dialog: { width: '100%', maxWidth: 420, alignSelf: 'center', borderRadius: 24,
    borderWidth: 1, padding: 20, gap: 12 },
  title: { fontSize: 21, fontWeight: '900' },
  message: { fontSize: 14, lineHeight: 21, marginBottom: 4 },
  action: { minHeight: 50, borderRadius: 14, justifyContent: 'center', alignItems: 'center', padding: 10 },
  actionText: { fontSize: 15, fontWeight: '800' },
});
