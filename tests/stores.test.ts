import assert from "node:assert/strict"
import { test } from "bun:test"
import { Effect, Layer } from "effect"
import { DefaultPreferences } from "../src/domain/preferences.ts"
import type { GalleryItem } from "../src/domain/gallery.ts"
import { ArtworkStore } from "../src/services/artwork-store.ts"
import { GalleryStore } from "../src/services/gallery-store.ts"
import { KeyValueStore } from "../src/services/key-value-store.ts"
import { PictureCatalog } from "../src/services/picture-catalog.ts"
import { PreferencesStore } from "../src/services/preferences-store.ts"

const stores = (capacity?: number) =>
  Layer.mergeAll(ArtworkStore.layer, GalleryStore.layer, PreferencesStore.layer, PictureCatalog.layer).pipe(
    Layer.provideMerge(KeyValueStore.layerMemory(capacity))
  )

const run = <A, E>(
  effect: Effect.Effect<A, E, ArtworkStore | GalleryStore | PreferencesStore | PictureCatalog | KeyValueStore>,
  capacity?: number
) => Effect.runPromise(effect.pipe(Effect.provide(stores(capacity))))

const item = (id: string): GalleryItem => ({
  id,
  pictureId: "castle",
  name: "Royal Castle",
  savedAt: 1,
  image: `data:image/jpeg;base64,${"A".repeat(200)}`
})

test("preferences round-trip, and corrupt data falls back to the defaults", () =>
  run(
    Effect.gen(function* () {
      const preferences = yield* PreferencesStore
      yield* preferences.save({ ...DefaultPreferences, mode: "brush", ink: "#43a047" })
      assert.equal((yield* preferences.load).mode, "brush")
      yield* (yield* KeyValueStore).set("preferences", "{not json")
      assert.deepEqual(yield* preferences.load, DefaultPreferences)
    })
  ))

test("artwork is saved per picture and listed as started", () =>
  run(
    Effect.gen(function* () {
      const artwork = yield* ArtworkStore
      yield* artwork.save("owl", { paint: "data:image/png;base64,AAAA", ink: null, stickers: null })
      assert.deepEqual(Object.keys(yield* artwork.started(["owl", "castle"])), ["owl"])
      yield* artwork.remove("owl")
      assert.deepEqual(yield* artwork.started(["owl"]), {})
    })
  ))

test("artwork is forgotten when its picture's drawing changes, and kept otherwise", () =>
  run(
    Effect.gen(function* () {
      const artwork = yield* ArtworkStore
      const paint = { paint: "data:image/png;base64,AAAA", ink: null, stickers: null }
      yield* artwork.forgetChanged({ owl: "v1", castle: "v1" })
      yield* artwork.save("owl", paint)
      yield* artwork.save("castle", paint)
      yield* artwork.forgetChanged({ owl: "v2", castle: "v1" })
      assert.deepEqual(Object.keys(yield* artwork.started(["owl", "castle"])), ["castle"])
    })
  ))

test("the gallery keeps newest first and drops the oldest when storage is full", () =>
  run(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      yield* gallery.add(item("a"))
      yield* gallery.add(item("b"))
      const added = yield* gallery.add(item("c"))
      assert.equal(added.droppedOldest, true)
      assert.deepEqual(
        (yield* gallery.list).map((entry) => entry.id),
        ["c", "b"]
      )
    }),
    800
  ))

test("imported pictures are found by id next to the built-in ones", () =>
  run(
    Effect.gen(function* () {
      const catalog = yield* PictureCatalog
      const picture = yield* catalog.addCustom("My dog", "data:image/png;base64,AAAA")
      assert.equal((yield* catalog.get(picture.id)).name, "My dog")
      assert.equal((yield* catalog.get("castle")).name, "Royal Castle")
      assert.equal((yield* catalog.custom).length, 1)
    })
  ))
