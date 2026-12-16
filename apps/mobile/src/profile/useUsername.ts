/**
 * The username, read from the store and shared by every screen that shows
 * it. Saving tells all of them and schedules the reminders again, so the
 * next notification already uses the new name.
 */
import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import { refreshReminders } from '@/reminders';
import { store } from '@/storage/db';
import { cleanUsername } from './username';

type Listener = (name: string | null) => void;
const listeners = new Set<Listener>();

const tell = (name: string | null) => listeners.forEach((l) => l(name));

export async function saveUsername(raw: string): Promise<void> {
  const name = cleanUsername(raw);
  await store.setSetting('username', name);
  tell(name);
  await refreshReminders();
}

/** Reads the name again, after a restore or after everything was deleted. */
export async function reloadUsername(): Promise<void> {
  tell(await store.getSetting('username'));
}

export function useUsername(): { name: string | null; loaded: boolean } {
  const [state, setState] = useState<{ name: string | null; loaded: boolean }>({ name: null, loaded: false });
  useEffect(() => {
    let live = true;
    const listener: Listener = (name) => live && setState({ name, loaded: true });
    listeners.add(listener);
    store.getSetting('username').then(listener);
    return () => {
      live = false;
      listeners.delete(listener);
    };
  }, []);
  return state;
}

/** "Good afternoon, Mila", or the plain greeting without a name. */
export function greetingFor(name: string | null, date: Date): string {
  const h = date.getHours();
  const part = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
  return name ? t(`username.greeting.${part}`, { name }) : t(`home.${part}`);
}
