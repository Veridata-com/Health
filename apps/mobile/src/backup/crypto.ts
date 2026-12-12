/**
 * The backup file format. Everything is encrypted with AES-256-GCM. The key
 * comes from a random recovery code, so it never depends on a weak password.
 * The developer never sees the file or the code.
 */
import * as Crypto from 'expo-crypto';
import type { BackupData } from '@/storage/types';

/** Crockford base32: no I, L, O or U, so the code is easy to copy by hand. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** 24 characters of 5 bits each: 120 random bits. */
const CODE_LENGTH = 24;

export function newRecoveryCode(): string {
  // 256 is a multiple of 32, so taking each byte mod 32 is unbiased.
  const bytes = Crypto.getRandomBytes(CODE_LENGTH);
  return Array.from(bytes, (b) => ALPHABET[b % 32]).join('');
}

/** The code in groups of four, as shown and as typed. */
export function formatCode(code: string): string {
  return (code.match(/.{1,4}/g) ?? []).join('-');
}

/** Uppercase, without spaces or dashes, with look-alike letters read as digits. */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function isCodeShaped(input: string): boolean {
  const n = normalizeCode(input);
  return n.length === CODE_LENGTH && [...n].every((c) => ALPHABET.includes(c));
}

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array((h.match(/.{2}/g) ?? []).map((x) => parseInt(x, 16)));

async function keyFor(code: string, salt: Uint8Array): Promise<Crypto.AESEncryptionKey> {
  const codeBytes = new TextEncoder().encode(normalizeCode(code));
  const input = new Uint8Array(salt.length + codeBytes.length);
  input.set(salt);
  input.set(codeBytes, salt.length);
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, input);
  return Crypto.AESEncryptionKey.import(new Uint8Array(digest));
}

interface BackupFile {
  app: 'Vitalic';
  kind: 'backup';
  format: 1;
  salt: string;
  data: string;
}

export async function sealBackup(data: BackupData, code: string): Promise<string> {
  const salt = Crypto.getRandomBytes(16);
  const key = await keyFor(code, salt);
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const sealed = await Crypto.aesEncryptAsync(plain, key);
  const file: BackupFile = { app: 'Vitalic', kind: 'backup', format: 1, salt: toHex(salt), data: await sealed.combined('base64') };
  return JSON.stringify(file);
}

export class BackupError extends Error {
  constructor(readonly reason: 'notBackup' | 'wrongCode') {
    super(reason);
  }
}

export async function openBackup(text: string, code: string): Promise<BackupData> {
  let file: BackupFile;
  try {
    file = JSON.parse(text) as BackupFile;
  } catch {
    throw new BackupError('notBackup');
  }
  if (file.app !== 'Vitalic' || file.kind !== 'backup' || file.format !== 1) throw new BackupError('notBackup');
  const key = await keyFor(code, fromHex(file.salt));
  let plain: Uint8Array;
  try {
    plain = await Crypto.aesDecryptAsync(Crypto.AESSealedData.fromCombined(file.data), key);
  } catch {
    // GCM checks the tag, so a wrong code fails here instead of giving garbage.
    throw new BackupError('wrongCode');
  }
  const data = JSON.parse(new TextDecoder().decode(plain)) as BackupData;
  if (data.format !== 1) throw new BackupError('notBackup');
  return data;
}

export function backupFileName(day: string): string {
  return `vitalic-backup-${day}.vitalic`;
}
