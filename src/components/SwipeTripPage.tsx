import { useMemo, type ReactNode } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { shouldCaptureTripSwipe, tripSwipeDirection } from '@/features/shopping/trip-pagination';
import { useAppTheme } from '@/theme-provider';

type Props = {
  children: ReactNode;
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  loading: boolean;
  onPrevious: () => void;
  onNext: () => void;
  itemLabel?: string;
};

export function SwipeTripPage({
  children, page, hasPrevious, hasNext, loading, onPrevious, onNext, itemLabel = 'trips',
}: Props) {
  const { colors } = useAppTheme();
  // Horizontal intent only; vertical ScrollView gestures and row taps remain usable.
  // Swiping left advances, and swiping right returns to the prior five entries.
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) =>
      !loading && (hasPrevious || hasNext) &&
      shouldCaptureTripSwipe(gesture.dx, gesture.dy),
    onPanResponderRelease: (_event, gesture) => {
      if (loading) return;
      const direction = tripSwipeDirection(gesture.dx, gesture.dy);
      if (direction === 'next' && hasNext) onNext();
      else if (direction === 'previous' && hasPrevious) onPrevious();
    },
    onPanResponderTerminationRequest: () => true,
  }), [loading, hasPrevious, hasNext, onNext, onPrevious]);

  return (
    <View style={{ gap: 10 }}>
      <View {...pan.panHandlers} style={{ gap: 10 }}>
        {children}
      </View>
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={'Previous five ' + itemLabel}
          accessibilityState={{ disabled: !hasPrevious || loading }}
          disabled={!hasPrevious || loading} onPress={onPrevious}
          style={[styles.button, { backgroundColor: colors.surfaceMuted }, (!hasPrevious || loading) && styles.disabled]}>
          <AppIcon name="chevron-left" size={17} color={colors.primaryDeep} />
          <Text style={[styles.buttonText, { color: colors.primaryDeep }]}>Previous</Text>
        </Pressable>
        <View style={{ alignItems: 'center', gap: 3 }}>
          <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '800' }}>Page {page}</Text>
          <Text style={{ color: colors.muted, fontSize: 10 }}>Swipe left / right</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={'Next five ' + itemLabel}
          accessibilityState={{ disabled: !hasNext || loading }}
          disabled={!hasNext || loading} onPress={onNext}
          style={[styles.button, { backgroundColor: colors.surfaceMuted }, (!hasNext || loading) && styles.disabled]}>
          <Text style={[styles.buttonText, { color: colors.primaryDeep }]}>Next</Text>
          <AppIcon name="chevron-right" size={17} color={colors.primaryDeep} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 6 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: 12, paddingHorizontal: 10, minHeight: 44, gap: 2 },
  buttonText: { fontWeight: '800', fontSize: 12 },
  disabled: { opacity: 0.35 },
});
