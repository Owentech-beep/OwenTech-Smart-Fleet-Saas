// Where document scans are kept (M2, Q-B). Private object storage is a paid service that needs
// Owen's approval (CLAUDE.md rule 9), so production has no store yet and uploads are off there.
// Development and tests use a folder on this machine.
//
// Keys are `<organisation id>/documents/<random id>`, built on the server from the session's
// organisation. Objects are never overwritten or deleted here: a replaced scan stays as history.
import 'server-only';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface FileStore {
  readonly kind: 'local';
  put(key: string, bytes: Uint8Array): Promise<void>;
  /** The stored bytes, or null if there is no such object. */
  get(key: string): Promise<Uint8Array | null>;
}

const KEY =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/documents\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function checkKey(key: string): string[] {
  if (!KEY.test(key)) throw new Error('Invalid storage key.');
  return key.split('/');
}

export function localFileStore(root: string): FileStore {
  return {
    kind: 'local',
    async put(key, bytes) {
      const file = path.join(root, ...checkKey(key));
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, bytes, { flag: 'wx' }); // never overwrite
    },
    async get(key) {
      try {
        return new Uint8Array(await readFile(path.join(root, ...checkKey(key))));
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw e;
      }
    },
  };
}

/**
 * The store for this server, or null when uploads are off. Production returns null until a
 * private bucket is approved and its adapter is written.
 */
export function fileStore(): FileStore | null {
  if (process.env.NODE_ENV === 'production') return null;
  if (process.env.FILE_STORAGE === 'off') return null;
  return localFileStore(process.env.LOCAL_FILE_STORAGE_DIR || path.join(process.cwd(), '.storage'));
}

export function uploadsEnabled(): boolean {
  return fileStore() !== null;
}
