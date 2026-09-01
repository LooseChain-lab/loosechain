import { Platform } from 'react-native';

const tintColorLight = '#F5A623';
const tintColorDark = '#F5A623';

export const Colors = {
  light: {
    text: '#1A1A1A',
    background: '#FAFAFA',
    tint: tintColorLight,
    icon: '#6B7280',
    tabIconDefault: '#9CA3AF',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

// LooseChain brand palette — used directly in screens for consistent
// buttons, balances, and cards regardless of light/dark mode.
export const Brand = {
  accent: '#F5A623',
  accentDark: '#C77F0E',
  dark: '#1A1A1A',
  surface: '#FFFFFF',
  background: '#FAFAFA',
  muted: '#6B7280',
  border: '#E5E5E5',
  success: '#1A7A2E',
};

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});