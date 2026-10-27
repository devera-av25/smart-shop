export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'system' | ThemeMode;

export const palettes = {
  light: {
    background: '#F5F7F1',
    surface: '#FFFFFF',
    surfaceMuted: '#EBF2E8',
    ink: '#14271D',
    muted: '#68796C',
    primary: '#187951',
    primaryDeep: '#10563B',
    border: '#DDE8DB',
    danger: '#B73D44',
    warning: '#98681B',
    track: '#DCE8D8',
    hero: '#143828',
    heroText: '#FAFFF5',
    heroMuted: '#BCD7C4',
    accent: '#D6EF80',
    onPrimary: '#FFFFFF',
    placeholder: '#839586',
  },
  dark: {
    background: '#0D1713',
    surface: '#192720',
    surfaceMuted: '#253A2B',
    ink: '#EFF8ED',
    muted: '#ADC1AF',
    primary: '#9ADCB3',
    primaryDeep: '#B4E8C2',
    border: '#314939',
    danger: '#FF979B',
    warning: '#F1BE75',
    track: '#35513B',
    hero: '#254632',
    heroText: '#FAFFF2',
    heroMuted: '#C7DEC8',
    accent: '#DCF48C',
    onPrimary: '#102619',
    placeholder: '#94AB97',
  },
} as const;

export type Palette = {
  [K in keyof typeof palettes.light]: string;
};
