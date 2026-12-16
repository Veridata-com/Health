/**
 * Placeholder digits drawn blurred. On phones Skia draws them with a real
 * blur, so no new native module is needed. The text is never real.
 */
import { Nunito_900Black } from '@expo-google-fonts/nunito';
import { Blur, Canvas, Text, useFont } from '@shopify/react-native-skia';
import { View } from 'react-native';

/** Enough blur that no digit can be read; big type needs relatively less. */
const blurFor = (size: number) => Math.max(3, Math.min(size * 0.22, 5.5));

export function BlurredDigits({ text, size, color }: { text: string; size: number; color: string }) {
  const font = useFont(Nunito_900Black, size);
  const pad = Math.ceil(size * 0.3);
  const height = Math.round(size * 1.3);
  // Before the font loads, hold the space of a typical number so the row does not jump.
  const width = font ? Math.ceil(font.measureText(text).width) + pad * 2 : Math.round(size * 2.2);
  if (!font) return <View style={{ width, height }} />;
  return (
    <Canvas style={{ width, height, marginHorizontal: -pad }} pointerEvents="none">
      <Text x={pad} y={Math.round(size * 1.02)} text={text} font={font} color={color}>
        <Blur blur={blurFor(size)} />
      </Text>
    </Canvas>
  );
}
