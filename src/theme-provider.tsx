import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { palettes, type Palette, type ThemeMode, type ThemePreference } from '@/theme';

const STORAGE_KEY = 'smart-shop.theme.preference.v1';
type ThemeContextValue = {
  colors: Palette;
  mode: ThemeMode;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const systemMode = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (active && (saved === 'system' || saved === 'dark' || saved === 'light')) {
        setPreferenceState(saved);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const mode: ThemeMode = preference === 'system'
    ? (systemMode === 'dark' ? 'dark' : 'light')
    : preference;
  const value = useMemo<ThemeContextValue>(() => ({
    colors: palettes[mode],
    mode,
    preference,
    setPreference: (next) => {
      setPreferenceState(next);
      void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
    },
  }), [mode, preference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useAppTheme must be used within AppThemeProvider');
  return value;
}
