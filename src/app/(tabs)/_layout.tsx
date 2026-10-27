import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors } from '@/theme';

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return <Text style={{ fontSize: 21, opacity: focused ? 1 : 0.56 }}>{emoji}</Text>;
}

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      tabBarStyle: {
        height: 66, paddingTop: 5, paddingBottom: 8,
        backgroundColor: colors.surface, borderTopColor: colors.border,
      },
    }}>
      <Tabs.Screen name="index" options={{
        title: 'Home', tabBarIcon: ({ focused }) => <TabIcon emoji="⌂" focused={focused} />,
      }} />
      <Tabs.Screen name="cart" options={{
        title: 'Cart', tabBarIcon: ({ focused }) => <TabIcon emoji="🛒" focused={focused} />,
      }} />
      <Tabs.Screen name="scan" options={{
        title: 'Add', tabBarIcon: ({ focused }) => <TabIcon emoji="＋" focused={focused} />,
      }} />
      <Tabs.Screen name="history" options={{
        title: 'History', tabBarIcon: ({ focused }) => <TabIcon emoji="◷" focused={focused} />,
      }} />
      <Tabs.Screen name="insights" options={{
        title: 'Insights', tabBarIcon: ({ focused }) => <TabIcon emoji="▥" focused={focused} />,
      }} />
    </Tabs>
  );
}
