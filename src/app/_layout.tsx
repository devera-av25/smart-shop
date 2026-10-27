import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShopProvider } from '@/features/shopping/ShopContext';
import { AppThemeProvider, useAppTheme } from '@/theme-provider';

function ThemedApp() {
  const { mode, colors } = useAppTheme();
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <ShopProvider>
          <ThemedApp />
        </ShopProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
