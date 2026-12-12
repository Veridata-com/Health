/**
 * On web, Skia draws through CanvasKit, a WebAssembly file served from
 * public/ (copied there by `setup-skia-web` on install). Charts wait for it.
 */
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { useEffect, useState } from 'react';

let loading: Promise<void> | null = null;
let loaded = false;

export function useSkiaReady(): boolean {
  const [ready, setReady] = useState(loaded);
  useEffect(() => {
    if (loaded) return;
    loading ??= LoadSkiaWeb({ locateFile: (file: string) => `/${file}` }).then(() => {
      loaded = true;
    });
    loading.then(() => setReady(true));
  }, []);
  return ready;
}
