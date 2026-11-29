import { Context, Effect, Layer, Option } from "effect"
import { AppConfig } from "../config.ts"
import { StorageFull } from "../domain/errors.ts"

const scoped = (key: string) => `${AppConfig.storagePrefix}${key}`

export class KeyValueStore extends Context.Service<
  KeyValueStore,
  {
    get(key: string): Effect.Effect<Option.Option<string>>
    set(key: string, value: string): Effect.Effect<void, StorageFull>
    remove(key: string): Effect.Effect<void>
    readonly clear: Effect.Effect<void>
  }
>()("storage/KeyValueStore") {
  static readonly layerBrowser = Layer.sync(KeyValueStore, () => {
    return KeyValueStore.of({
      get: (key) =>
        Effect.sync(() => {
          try {
            return Option.fromNullishOr(localStorage.getItem(scoped(key)))
          } catch {
            return Option.none()
          }
        }),
      set: (key, value) =>
        Effect.try({
          try: () => localStorage.setItem(scoped(key), value),
          catch: () => new StorageFull({ key })
        }),
      remove: (key) =>
        Effect.sync(() => {
          try {
            localStorage.removeItem(scoped(key))
          } catch {
            return
          }
        }),
      clear: Effect.sync(() => {
        try {
          Object.keys(localStorage)
            .filter((key) => key.startsWith(AppConfig.storagePrefix))
            .forEach((key) => localStorage.removeItem(key))
        } catch {
          return
        }
      })
    })
  })

  static readonly layerMemory = (capacity = Number.POSITIVE_INFINITY) =>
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
