/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Lightweight, safe shim for `idb` used by `@firebase/app`'s heartbeat storage.
 *
 * Fixes an upstream `idb` issue where `cacheDonePromiseForTransaction(tx)`
 * eagerly creates an unattached Promise for every `IDBTransaction` (including
 * `upgradeneeded` and read/write transactions). When Safari/WebKit or embedded
 * iframes abort an IndexedDB transaction before `tx.done` is awaited, that
 * unattached Promise fires an unhandled `DOMException("AbortError")`.
 *
 * By attaching an internal noop rejection handler to each transaction's `done`
 * promise, callers that `await tx.done` still catch rejections normally while
 * unawaited aborts never surface as unhandled promise rejections.
 */

export interface OpenDBCallbacks {
  upgrade?: (
    database: WrappedIDBDatabase,
    oldVersion: number,
    newVersion: number | null,
    transaction: WrappedIDBTransaction,
    event: IDBVersionChangeEvent
  ) => void;
  blocked?: (
    currentVersion: number,
    blockedVersion: number | null,
    event: IDBVersionChangeEvent
  ) => void;
  blocking?: (
    currentVersion: number,
    blockedVersion: number | null,
    event: IDBVersionChangeEvent
  ) => void;
  terminated?: () => void;
}

type WrappedIDBObjectStore = IDBObjectStore & Record<string, unknown>;
type WrappedIDBTransaction = IDBTransaction & {
  done: Promise<void>;
  store?: WrappedIDBObjectStore;
  objectStore: (name: string) => WrappedIDBObjectStore;
};
type WrappedIDBDatabase = IDBDatabase & {
  transaction: (
    storeNames: string | Iterable<string>,
    mode?: IDBTransactionMode,
    options?: IDBTransactionOptions
  ) => WrappedIDBTransaction;
  [key: string]: unknown;
};

const transactionDoneMap = new WeakMap<IDBTransaction, Promise<void>>();
const transformCache = new WeakMap<object, unknown>();
const reverseTransformCache = new WeakMap<object, unknown>();

function promisifyRequest<T = unknown>(request: IDBRequest<T>): Promise<T> {
  const promise = new Promise<T>((resolve, reject) => {
    const unlisten = () => {
      request.removeEventListener('success', success);
      request.removeEventListener('error', error);
    };
    const success = () => {
      resolve(wrap(request.result) as T);
      unlisten();
    };
    const error = () => {
      reject(request.error ?? new DOMException('IDBRequest failed', 'AbortError'));
      unlisten();
    };
    request.addEventListener('success', success);
    request.addEventListener('error', error);
  });
  reverseTransformCache.set(promise, request);
  return promise;
}

function getOrCreateTransactionDone(tx: IDBTransaction): Promise<void> {
  const existing = transactionDoneMap.get(tx);
  if (existing) return existing;

  const done = new Promise<void>((resolve, reject) => {
    const unlisten = () => {
      tx.removeEventListener('complete', complete);
      tx.removeEventListener('error', error);
      tx.removeEventListener('abort', error);
    };
    const complete = () => {
      resolve();
      unlisten();
    };
    const error = () => {
      reject(tx.error || new DOMException('AbortError', 'AbortError'));
      unlisten();
    };
    tx.addEventListener('complete', complete);
    tx.addEventListener('error', error);
    tx.addEventListener('abort', error);
  });

  // Prevent unhandledrejection when the transaction aborts before `tx.done` is awaited
  // (e.g. during `upgradeneeded`, tab suspension, or an earlier request error).
  done.catch(() => {});

  transactionDoneMap.set(tx, done);
  return done;
}

const READ_SHORTCUTS = new Set(['get', 'getKey', 'getAll', 'getAllKeys', 'count']);
const WRITE_SHORTCUTS = new Set(['put', 'add', 'delete', 'clear']);

function isProxyable(value: unknown): value is object {
  if (!value || typeof value !== 'object') return false;
  return (
    (typeof IDBDatabase !== 'undefined' && value instanceof IDBDatabase) ||
    (typeof IDBObjectStore !== 'undefined' && value instanceof IDBObjectStore) ||
    (typeof IDBIndex !== 'undefined' && value instanceof IDBIndex) ||
    (typeof IDBTransaction !== 'undefined' && value instanceof IDBTransaction) ||
    (typeof IDBCursor !== 'undefined' && value instanceof IDBCursor)
  );
}

const proxyTraps: ProxyHandler<object> = {
  get(target, prop, receiver) {
    if (typeof IDBTransaction !== 'undefined' && target instanceof IDBTransaction) {
      if (prop === 'done') return getOrCreateTransactionDone(target);
      if (prop === 'store') {
        return target.objectStoreNames.length > 1
          ? undefined
          : (receiver as WrappedIDBTransaction).objectStore(target.objectStoreNames[0]);
      }
    }

    if (
      typeof IDBDatabase !== 'undefined' &&
      target instanceof IDBDatabase &&
      typeof prop === 'string' &&
      !(prop in target)
    ) {
      const fromIndex = prop.endsWith('FromIndex');
      const methodName = fromIndex ? prop.slice(0, -'FromIndex'.length) : prop;
      const isWrite = WRITE_SHORTCUTS.has(methodName);
      if (isWrite || READ_SHORTCUTS.has(methodName)) {
        return async function (storeName: string, ...args: unknown[]) {
          const tx = (receiver as WrappedIDBDatabase).transaction(
            storeName,
            isWrite ? 'readwrite' : 'readonly'
          ) as WrappedIDBTransaction;
          const store = tx.objectStore(storeName);
          const targetObj = fromIndex
            ? (store.index(args.shift() as string) as unknown as Record<
                string,
                (...a: unknown[]) => Promise<unknown>
              >)
            : (store as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>);
          const result = await targetObj[methodName](...args);
          if (isWrite) await tx.done;
          return result;
        };
      }
    }

    const raw = Reflect.get(target, prop, target);
    if (typeof raw === 'function') {
      return function (this: unknown, ...args: unknown[]) {
        const unwrappedThis =
          this && typeof this === 'object' ? reverseTransformCache.get(this) ?? this : target;
        const result = (raw as (...a: unknown[]) => unknown).apply(unwrappedThis, args);
        return wrap(result);
      };
    }
    return wrap(raw);
  },
  set(target, prop, value) {
    return Reflect.set(target, prop, value);
  },
  has(target, prop) {
    if (
      typeof IDBTransaction !== 'undefined' &&
      target instanceof IDBTransaction &&
      (prop === 'done' || prop === 'store')
    ) {
      return true;
    }
    return prop in target;
  },
};

export function wrap<T>(value: T): T {
  if (typeof IDBRequest !== 'undefined' && value instanceof IDBRequest) {
    return promisifyRequest(value) as unknown as T;
  }
  if (!value || (typeof value !== 'object' && typeof value !== 'function')) {
    return value;
  }
  if (transformCache.has(value as object)) {
    return transformCache.get(value as object) as T;
  }
  if (typeof IDBTransaction !== 'undefined' && value instanceof IDBTransaction) {
    getOrCreateTransactionDone(value);
  }
  if (isProxyable(value)) {
    const proxied = new Proxy(value, proxyTraps);
    transformCache.set(value, proxied);
    reverseTransformCache.set(proxied, value);
    return proxied as unknown as T;
  }
  return value;
}

export function unwrap<T>(value: T): T {
  if (value && typeof value === 'object') {
    return (reverseTransformCache.get(value as object) as T) ?? value;
  }
  return value;
}

export function openDB(
  name: string,
  version?: number,
  { blocked, upgrade, blocking, terminated }: OpenDBCallbacks = {}
): Promise<WrappedIDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is unavailable in this environment'));
  }

  let request: IDBOpenDBRequest;
  try {
    request = indexedDB.open(name, version);
  } catch (err) {
    return Promise.reject(err);
  }

  const openPromise = wrap(request) as unknown as Promise<WrappedIDBDatabase>;

  if (upgrade) {
    request.addEventListener('upgradeneeded', (event) => {
      try {
        upgrade(
          wrap(request.result) as WrappedIDBDatabase,
          event.oldVersion,
          event.newVersion,
          wrap(request.transaction) as WrappedIDBTransaction,
          event
        );
      } catch {
        // Avoid uncaught upgrade exceptions aborting without rejection handling
      }
    });
  }

  if (blocked) {
    request.addEventListener('blocked', (event) =>
      blocked(event.oldVersion, event.newVersion, event)
    );
  }

  openPromise
    .then((db) => {
      if (terminated) db.addEventListener('close', () => terminated());
      if (blocking) {
        db.addEventListener('versionchange', (event) =>
          blocking(event.oldVersion, event.newVersion, event)
        );
      }
    })
    .catch(() => {});

  return openPromise;
}

export function deleteDB(
  name: string,
  { blocked }: { blocked?: (currentVersion: number, event: Event) => void } = {}
): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve();
  }
  const request = indexedDB.deleteDatabase(name);
  if (blocked) {
    request.addEventListener('blocked', (event) => {
      blocked((event as IDBVersionChangeEvent).oldVersion, event);
    });
  }
  return (wrap(request) as unknown as Promise<unknown>).then(() => undefined);
}
