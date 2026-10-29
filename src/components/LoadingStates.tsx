import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, StyleSheet, View, type DimensionValue,
} from 'react-native';
import { Card } from '@/components/ui';
import { useAppTheme } from '@/theme-provider';

type Variant = 'home' | 'insights' | 'rows' | 'cart';
type Props = { variant: Variant; rows?: number };

// One animation drives each group of placeholders, not one timer per skeleton.
// No third-party shimmer dependency; reduced-motion users see static placeholders.
export function LoadingPlaceholder({ variant, rows = 3 }: Props) {
  const { colors } = useAppTheme();
  const opacity = useRef(new Animated.Value(0.55)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (alive) setReduceMotion(value);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (reduceMotion) { opacity.setValue(0.65); return; }
    const motion = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.94, duration: 850, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.40, duration: 850, useNativeDriver: true }),
    ]));
    motion.start();
    return () => motion.stop();
  }, [opacity, reduceMotion]);

  function bar(width: DimensionValue, height: number, radius = 8) {
    return <Animated.View style={{
      width, height, borderRadius: radius, backgroundColor: colors.track, opacity,
    }} />;
  }

  const row = (index: number) => (
    <View key={index} style={styles.row}>
      {bar(38, 38, 12)}
      <View style={styles.rowText}>{bar('67%', 13)}{bar('43%', 10)}</View>
      {bar(44, 13)}
    </View>
  );

  if (variant === 'rows') return (
    <View accessibilityLabel="Loading list" accessibilityRole="progressbar" style={{ gap: 10 }}>
      {Array.from({ length: Math.min(Math.max(rows, 1), 5) }, (_, index) =>
        <Card key={index}>{row(index)}</Card>)}
    </View>
  );

  if (variant === 'home') return (
    <View accessibilityLabel="Loading your budget" accessibilityRole="progressbar" style={{ gap: 14 }}>
      <Card style={styles.heroCard}>
        {bar('45%', 12)}
        {bar('74%', 37, 12)}
        {bar('95%', 12)}
        {bar('100%', 7, 5)}
        <View style={styles.twoCol}>{bar('42%', 35)}{bar('42%', 35)}</View>
      </Card>
      <View style={styles.twoCol}>
        <View style={[styles.miniCard, { backgroundColor: colors.surface }]}>{bar('64%', 10)}{bar('85%', 23)}{bar('73%', 10)}</View>
        <View style={[styles.miniCard, { backgroundColor: colors.surface }]}>{bar('64%', 10)}{bar('85%', 23)}{bar('73%', 10)}</View>
      </View>
      <Card>{row(0)}{row(1)}</Card>
    </View>
  );

  if (variant === 'cart') return (
    <View accessibilityLabel="Loading your cart" accessibilityRole="progressbar" style={{ gap: 10 }}>
      <Card>{bar('50%', 12)}{bar('68%', 31)}{bar('88%', 10)}</Card>
      {row(0)}{row(1)}
    </View>
  );

  return (
    <View accessibilityLabel="Loading spending insights" accessibilityRole="progressbar" style={{ gap: 14 }}>
      <Card style={styles.heroCard}>
        {bar('44%', 12)}{bar('76%', 38)}{bar('67%', 11)}
        <View style={styles.twoCol}>{bar('43%', 46)}{bar('43%', 46)}</View>
      </Card>
      <Card>
        {bar('50%', 15)}
        <View style={styles.chart}>
          {[42, 72, 32, 85, 59, 66].map((height, index) => (
            <View key={index} style={styles.chartColumn}>{bar('66%', height, 6)}</View>
          ))}
        </View>
      </Card>
      <Card>{bar('61%', 15)}{row(0)}{row(1)}</Card>
    </View>
  );
}

export function InlineLoader({ label = 'Refreshing data' }: { label?: string }) {
  const { colors } = useAppTheme();
  return (
    <View accessibilityLabel={label} accessibilityRole="progressbar"
      style={{ alignItems: 'center', justifyContent: 'center', minWidth: 24, minHeight: 24 }}>
      <ActivityIndicator size="small" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  rowText: { flex: 1, gap: 9 },
  heroCard: { paddingVertical: 20, gap: 16 },
  twoCol: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  miniCard: { borderRadius: 16, padding: 15, flex: 1, gap: 10 },
  chart: { flexDirection: 'row', height: 100, alignItems: 'flex-end', marginTop: 16, gap: 8 },
  chartColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
});
