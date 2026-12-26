// Where files that must not be lost are kept: a key and its bytes, like a bucket. Postgres for now (postgresFiles.ts).
// To move to Spaces/S3: write a class with these four methods, run test/fileStore.test.ts on it, copy every key over, and
// pass it in server.ts instead. Nothing else knows where files are.

export interface StoredFile {
  key: string
  size: number
  /** When it was last saved. */
  updated: Date
}

export interface FileStore {
  /** Saves the whole file, replacing the one there: a reader sees the old or the new one, never a mix. */
  put(key: string, bytes: Uint8Array): Promise<void>
  /** undefined: no such file. */
  get(key: string): Promise<Uint8Array | undefined>
  /** Files that aren't there are ignored. */
  delete(keys: string[]): Promise<void>
  /** Every file whose key starts with `prefix`. */
  list(prefix: string): Promise<StoredFile[]>
}
