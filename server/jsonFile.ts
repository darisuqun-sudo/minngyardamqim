import { randomBytes } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function writeJsonAtomically(file: string, value: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  const temporaryFile = `${file}.${randomBytes(8).toString('hex')}.tmp`;
  try {
    writeFileSync(temporaryFile, JSON.stringify(value, null, 2) + '\n', { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    renameSync(temporaryFile, file);
  } finally {
    rmSync(temporaryFile, { force: true });
  }
}
