import { Context, Effect, Layer, Option } from "effect"
import type { Scope } from "effect"
import { AppConfig } from "../config.ts"
import { StorageFull, StorageUnavailable } from "../domain/errors.ts"
import type { StorageError } from "../domain/errors.ts"

const scoped = (key: string) => `${AppConfig.storagePrefix}${key}`

interface KeyValueStoreShape {
  get(key: string): Effect.Effect<Option.Option<string>>
  set(key: string, value: string): Effect.Effect<void, StorageError>
  remove(key: string): Effect.Effect<void, StorageUnavailable>
  readonly clear: Effect.Effect<void, StorageUnavailable>
}

const QuotaErrorNames: ReadonlySet<unknown> = new Set(["QuotaExceededError", "NS_ERROR_DOM_QUOTA_REACHED"])

const isQuotaError = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "name" in error && QuotaErrorNames.has(error.name)

const storageError =
  (key: string) =>
  (error: unknown): StorageError =>
    isQuotaError(error) ? new StorageFull({ key }) : new StorageUnavailable({ key })

const unavailable = (key: string) => (): StorageUnavailable => new StorageUnavailable({ key })

const localStorageKeys: Effect.Effect<ReadonlyArray<string>, StorageUnavailable> = Effect.try({
  try: () => Object.keys(localStorage).filter((key) => key.startsWith(AppConfig.storagePrefix)),
  catch: unavailable(AppConfig.storagePrefix)
})

const removeLocalKeys = (keys: ReadonlyArray<string>): Effect.Effect<void, StorageUnavailable> =>
  Effect.try({
    try: () => keys.forEach((key) => localStorage.removeItem(key)),
    catch: unavailable(AppConfig.storagePrefix)
  })

const browserStore = (): KeyValueStoreShape => ({
  get: (key) =>
    Effect.try({
      try: () => Option.fromNullishOr(localStorage.getItem(scoped(key))),
      catch: unavailable(key)
    }).pipe(Effect.catchTag("StorageUnavailable", () => Effect.succeedNone)),
  set: (key, value) =>
    Effect.try({
      try: () => localStorage.setItem(scoped(key), value),
      catch: storageError(key)
    }),
  remove: (key) =>
    Effect.try({
      try: () => localStorage.removeItem(scoped(key)),
      catch: unavailable(key)
    }),
  clear: localStorageKeys.pipe(Effect.flatMap(removeLocalKeys))
})

const transact = <A, E>(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  use: (store: IDBObjectStore) => () => A,
  onError: (error: unknown) => E
): Effect.Effect<A, E> =>
  Effect.try({
    try: () => {
      const transaction = database.transaction(AppConfig.database.store, mode)
      return { transaction, result: use(transaction.objectStore(AppConfig.database.store)) }
    },
    catch: onError
  }).pipe(
    Effect.flatMap(({ transaction, result }) =>
      Effect.callback<A, E>((resume) => {
        transaction.addEventListener("complete", () => resume(Effect.succeed(result())))
        transaction.addEventListener("abort", () => resume(Effect.fail(onError(transaction.error))))
      })
    )
  )

const openDatabase: Effect.Effect<IDBDatabase, StorageUnavailable> = Effect.try({
  try: () => indexedDB.open(AppConfig.database.name, AppConfig.database.version),
  catch: unavailable(AppConfig.database.name)
}).pipe(
  Effect.flatMap((opening) =>
    Effect.callback<IDBDatabase, StorageUnavailable>((resume) => {
      const fail = () => resume(Effect.fail(new StorageUnavailable({ key: AppConfig.database.name })))
      opening.addEventListener("upgradeneeded", () => {
        if (!opening.result.objectStoreNames.contains(AppConfig.database.store)) {
          opening.result.createObjectStore(AppConfig.database.store)
        }
      })
      opening.addEventListener("success", () => resume(Effect.succeed(opening.result)))
      opening.addEventListener("error", fail)
      opening.addEventListener("blocked", fail)
      return Effect.sync(() => opening.addEventListener("success", () => opening.result.close()))
    })
  )
)

const acquireDatabase: Effect.Effect<IDBDatabase, StorageUnavailable, Scope.Scope> = Effect.acquireRelease(
  openDatabase,
  (database) => Effect.sync(() => database.close())
)

const loadEntries = (database: IDBDatabase): Effect.Effect<Map<string, string>, StorageUnavailable> =>
  transact(
    database,
    "readonly",
    (store) => {
      const keys = store.getAllKeys()
      const values = store.getAll()
      return () =>
        new Map(
          keys.result.flatMap((key, index) => {
            const value: unknown = values.result[index]
            return typeof key === "string" && typeof value === "string" ? [[key, value] as const] : []
          })
        )
    },
    unavailable(AppConfig.database.name)
  )

const moveFromLocalStorage = (database: IDBDatabase, entries: Map<string, string>): Effect.Effect<void, StorageError> =>
  Effect.gen(function* () {
    const legacy = yield* localStorageKeys.pipe(
      Effect.catchTag("StorageUnavailable", () => Effect.succeed<ReadonlyArray<string>>([]))
    )
    const moved = yield* Effect.try({
      try: () =>
        legacy.flatMap((scopedKey) => {
          const key = scopedKey.slice(AppConfig.storagePrefix.length)
          const value = localStorage.getItem(scopedKey)
          return value !== null && !entries.has(key) ? [[key, value] as const] : []
        }),
      catch: unavailable(AppConfig.storagePrefix)
    })
    if (moved.length > 0) {
      yield* transact(
        database,
        "readwrite",
        (store) => {
          moved.forEach(([key, value]) => store.put(value, key))
          return () => undefined
        },
        storageError(AppConfig.storagePrefix)
      )
      moved.forEach(([key, value]) => entries.set(key, value))
    }
    yield* removeLocalKeys(legacy)
  })

const askToPersist = (): void => {
  void globalThis.navigator?.storage?.persist?.().catch(() => false)
}

const databaseStore = (database: IDBDatabase, entries: Map<string, string>): KeyValueStoreShape => ({
  get: (key) => Effect.sync(() => Option.fromNullishOr(entries.get(key))),
  set: (key, value) =>
    transact(
      database,
      "readwrite",
      (store) => {
        store.put(value, key)
        return () => undefined
      },
      storageError(key)
    ).pipe(Effect.andThen(Effect.sync(() => void entries.set(key, value)))),
  remove: (key) =>
    transact(
      database,
      "readwrite",
      (store) => {
        store.delete(key)
        return () => undefined
      },
      unavailable(key)
    ).pipe(Effect.andThen(Effect.sync(() => void entries.delete(key)))),
  clear: transact(
    database,
    "readwrite",
    (store) => {
      store.clear()
      return () => undefined
    },
    unavailable(AppConfig.database.name)
  ).pipe(
    Effect.andThen(Effect.sync(() => entries.clear())),
    Effect.andThen(localStorageKeys),
    Effect.flatMap(removeLocalKeys)
  )
})

export class KeyValueStore extends Context.Service<KeyValueStore, KeyValueStoreShape>()("storage/KeyValueStore") {
  static readonly layerDevice = Layer.effect(
    KeyValueStore,
    Effect.gen(function* () {
      const database = yield* acquireDatabase
      const entries = yield* loadEntries(database)
      yield* moveFromLocalStorage(database, entries)
      askToPersist()
      return KeyValueStore.of(databaseStore(database, entries))
    }).pipe(
      Effect.catchTags({
        StorageFull: () => Effect.sync(() => KeyValueStore.of(browserStore())),
        StorageUnavailable: () => Effect.sync(() => KeyValueStore.of(browserStore()))
      })
    )
  )

  static readonly layerMemory = (capacity = Number.POSITIVE_INFINITY): Layer.Layer<KeyValueStore> =>
    Layer.sync(KeyValueStore, () => {
      const entries = new Map<string, string>()
      const used = () => [...entries.values()].reduce((total, value) => total + value.length, 0)
      return KeyValueStore.of({
        get: (key) => Effect.sync(() => Option.fromNullishOr(entries.get(key))),
        set: (key, value) =>
          Effect.suspend(() => {
            const next = used() - (entries.get(key)?.length ?? 0) + value.length
            if (next > capacity) {
              return Effect.fail(new StorageFull({ key }))
            }
            entries.set(key, value)
            return Effect.void
          }),
        remove: (key) => Effect.sync(() => void entries.delete(key)),
        clear: Effect.sync(() => entries.clear())
      })
    })
}
