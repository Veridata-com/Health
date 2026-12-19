/** The pixel avatar drawn with Skia (AvatarView.web.tsx draws it as SVG). */
import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { View } from 'react-native';
import { AVATAR_GRID, avatarLayers } from './parts';
import type { Avatar } from './parts';

export function AvatarView({ avatar, size = 48, dim = false }: { avatar: Avatar; size?: number; dim?: boolean }) {
  const layers = useMemo(() => avatarLayers(avatar).map((l) => ({ color: l.color, path: Skia.Path.MakeFromSVGString(l.d) })), [avatar]);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.22, overflow: 'hidden', opacity: dim ? 0.4 : 1 }}>
      <Canvas style={{ width: size, height: size }} pointerEvents="none">
        <Group transform={[{ scale: size / AVATAR_GRID }]}>
          {layers.map((l) => (l.path ? <Path key={l.color} path={l.path} color={l.color} antiAlias={false} /> : null))}
        </Group>
      </Canvas>
    </View>
  );
}
