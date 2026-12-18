/** The Vitalic wordmark: "vitalic" in lower case Fraunces italic. */
import { Text } from 'react-native';
import { displayFamily } from '@/theme';

export function Wordmark({ size, color }: { size: number; color: string }) {
  return (
    <Text style={{ fontFamily: displayFamily(700, true), fontSize: size, lineHeight: size * 1.15, color }} maxFontSizeMultiplier={1} accessibilityLabel="Vitalic">
      {'vitalic'}
    </Text>
  );
}
