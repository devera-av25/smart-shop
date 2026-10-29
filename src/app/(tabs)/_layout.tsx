import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthContext';
import { useAppTheme } from '@/theme-provider';
import { AppIcon, type AppIconName } from '@/components/AppIcon';

function TabIcon({ name, focused, activeColor, inactiveColor }: {
  name: AppIconName; focused: boolean; activeColor: string; inactiveColor: string;
}) {
  return (
    <View style={{
      minWidth: 46, minHeight: 34, borderRadius: 13,
      backgroundColor: focused ? activeColor : 'transparent',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <AppIcon name={name} size={21} color={focused ? '#173D27' : inactiveColor} />
    </View>
  );
}

export default function TabLayout() {
  const { configured, ready, session } = useAuth();
  const { colors } = useAppTheme();
  const icon = (name: AppIconName) => ({ focused }: { focused: boolean }) =>
    <TabIcon name={name} focused={focused} activeColor={colors.accent}
      inactiveColor={colors.muted} />;

  if (!ready) return (
    <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
  if (configured && !session) return <Redirect href="/sign-in" />;

  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: { fontSize: 11, fontWeight: '800' },
      tabBarStyle: {
        height: 68, paddingTop: 5, paddingBottom: 7,
        backgroundColor: colors.surface, borderTopColor: colors.border,
      },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('house') }} />
      <Tabs.Screen name="cart" options={{ title: 'Cart', tabBarIcon: icon('shopping-cart') }} />
      <Tabs.Screen name="scan" options={{ title: 'Add', tabBarIcon: icon('scan-line') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('history') }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights', tabBarIcon: icon('chart-no-axes-column') }} />
    </Tabs>
  );
}
