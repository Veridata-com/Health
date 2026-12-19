/**
 * The user's avatar, shared by every screen that shows it. The first read
 * makes and saves a random one from the free parts.
 */
import { useEffect, useState } from 'react';
import { store } from '@/storage/db';
import { parseAvatar, randomAvatar } from './parts';
import type { Avatar } from './parts';

type Listener = (a: Avatar) => void;
const listeners = new Set<Listener>();
let current: Avatar | null = null;
let loading: Promise<Avatar> | null = null;

async function load(): Promise<Avatar> {
  const saved = parseAvatar(await store.getSetting('avatar'));
  if (saved) return saved;
  const fresh = randomAvatar();
  await store.setSetting('avatar', JSON.stringify(fresh));
  return fresh;
}

export async function saveAvatar(a: Avatar): Promise<void> {
  current = a;
  listeners.forEach((l) => l(a));
  await store.setSetting('avatar', JSON.stringify(a));
}

/** Reads the avatar again, after a restore or after everything was deleted. */
export async function reloadAvatar(): Promise<void> {
  current = null;
  loading = null;
  const a = await load();
  current = a;
  listeners.forEach((l) => l(a));
}

export function useAvatar(): Avatar | null {
  const [a, setA] = useState<Avatar | null>(current);
  useEffect(() => {
    listeners.add(setA);
    if (!current) {
      loading ??= load();
      loading.then((v) => {
        current = v;
        setA(v);
      });
    }
    return () => {
      listeners.delete(setA);
    };
  }, []);
  return a;
}
