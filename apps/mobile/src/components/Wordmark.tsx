/** The Nunio wordmark: "Nunio" in lower case Baloo 2. */
import { Text } from 'react-native';
import { displayFamily } from '@/theme';

export function Wordmark({ size, color }: { size: number; color: string }) {
  return (
    <Text style={{ fontFamily: displayFamily(800), fontSize: size, lineHeight: size * 1.15, color }} maxFontSizeMultiplier={1} accessibilityLabel="Nunio">
      {'nunio'}
    </Text>
  );
}
