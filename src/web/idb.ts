/** IndexedDB stores browser stories and recovery state. */
const DB_NAME = "sequill";
const DB_VERSION = 1;

export type StoreName = "stories" | "app";

let opening: Promise<IDBDatabase> | null = null;

const open = (): Promise<IDBDatabase> => {
  if (opening) return opening;
  const current: Promise<IDBDatabase> = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("stories")) db.createObjectStore("stories");
      if (!db.objectStoreNames.contains("app")) db.createObjectStore("app");
    };
    request.onsuccess = () => {
      const db = request.result;
      // Close and forget unusable connections so upgrades/deletion elsewhere don't block future opens.
      const forget = () => {
        if (opening === current) opening = null;
      };
      db.onversionchange = () => {
        db.close();
        forget();
      };
      db.onclose = forget;
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    if (opening === current) opening = null;
    throw error;
  });
  opening = current;
  return current;
};

const run = async <T>(
  store: StoreName,
  mode: IDBTransactionMode,
  act: (objects: IDBObjectStore) => IDBRequest<T>,
): Promise<T> => {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = act(transaction.objectStore(store));
    // Resolve once the transaction commits, so a write is on disk when it resolves.
    transaction.oncomplete = () => resolve(request.result);
    // A request failure sets transaction.error on abort, including quota errors.
    transaction.onabort = () => reject(transaction.error ?? request.error);
  });
};

/** Atomic read-modify-write across tabs; undefined deletes, a thrown error aborts. */
export const idbUpdate = async <T>(
  store: StoreName,
  key: string,
  update: (current: T | undefined) => T | undefined,
): Promise<T | undefined> => {
  const db = await open();
  return new Promise<T | undefined>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const objects = transaction.objectStore(store);
    let next: T | undefined;
    let failure: unknown = null;
    const read = objects.get(key);
    read.onsuccess = () => {
      try {
        next = update(read.result as T | undefined);
        if (next === undefined) objects.delete(key);
        else objects.put(next, key);
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(next);
    transaction.onabort = () => reject(failure ?? transaction.error ?? read.error);
  });
};

/** Move a record atomically; return the moved value, or undefined if absent. */
export const idbMove = async <T>(store: StoreName, from: string, to: string): Promise<T | undefined> => {
  const db = await open();
  return new Promise<T | undefined>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const objects = transaction.objectStore(store);
    let failure: unknown = null;
    const read = objects.get(from);
    read.onsuccess = () => {
      if (read.result === undefined) return;
      try {
        objects.put(read.result, to);
        objects.delete(from);
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(read.result as T | undefined);
    transaction.onabort = () => reject(failure ?? transaction.error ?? read.error);
  });
};

export const idbGet = <T>(store: StoreName, key: string): Promise<T | undefined> =>
  run<T | undefined>(store, "readonly", (objects) => objects.get(key));

export const idbPut = async (store: StoreName, key: string, value: unknown): Promise<void> => {
  await run(store, "readwrite", (objects) => objects.put(value, key));
};

export const idbDelete = async (store: StoreName, key: string): Promise<void> => {
  await run(store, "readwrite", (objects) => objects.delete(key));
};

export const idbKeys = async (store: StoreName): Promise<string[]> =>
  (await run(store, "readonly", (objects) => objects.getAllKeys())).map(String);

/** Forgets the open connection; for tests, which delete the database between cases. */
export const closeIdb = async () => {
  const db = await opening?.catch((): null => null);
  db?.close();
  opening = null;
};
