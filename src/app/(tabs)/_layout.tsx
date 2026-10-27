import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';
import { useAppTheme } from '@/theme-provider';

function TabIcon({ symbol, focused, activeColor }: { symbol: string; focused: boolean; activeColor: string }) {
  return (
    <View style={{
      minWidth: 44, minHeight: 30, borderRadius: 12,
      backgroundColor: focused ? activeColor : 'transparent',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ fontSize: 21, fontWeight: '700', color: focused ? '#153022' : '#8AA594' }}>
        {symbol}
      </Text>
    </View>
  );
}

export default function TabLayout() {
  const { colors } = useAppTheme();
  const icon = (symbol: string) => ({ focused }: { focused: boolean }) =>
    <TabIcon symbol={symbol} focused={focused} activeColor={colors.accent} />;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: { fontSize: 11, fontWeight: '800' },
      tabBarStyle: {
        height: 69, paddingTop: 6, paddingBottom: 8,
        backgroundColor: colors.surface, borderTopColor: colors.border,
      },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('⌂') }} />
      <Tabs.Screen name="cart" options={{ title: 'Cart', tabBarIcon: icon('▣') }} />
      <Tabs.Screen name="scan" options={{ title: 'Add', tabBarIcon: icon('+') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('◷') }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights', tabBarIcon: icon('▥') }} />
    </Tabs>
  );
}
