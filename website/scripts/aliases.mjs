// Path aliases that let the website reuse the app's engine, data and quiz.
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = path.resolve(SITE, '..');

export const aliases = {
  '@vitalic/engine': path.join(REPO, 'packages/engine/src/index.ts'),
  '@vitalic/evidence': path.join(REPO, 'packages/evidence'),
  '@vitalic/baseline': path.join(REPO, 'packages/baseline'),
  '@vitalic/design': path.join(REPO, 'packages/design'),
  '@': path.join(REPO, 'apps/mobile/src'),
};
