import { useColorScheme } from 'react-native';
import colors from '@/constants/colors';

type ColorPalette = typeof colors.light;

/**
 * Returns the design tokens for the current color scheme.
 * Automatically picks the dark palette when the device is in dark mode
 * and a `dark` key exists in constants/colors.ts.
 */
export function useColors(): ColorPalette & { radius: number } {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark' && 'dark' in colors;
  const palette: ColorPalette = isDark
    ? (colors as { light: ColorPalette; dark: ColorPalette }).dark
    : colors.light;
  return { ...palette, radius: colors.radius };
}
