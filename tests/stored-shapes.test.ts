import assert from "node:assert/strict"
import { test } from "bun:test"
import { Effect, Layer, Option, Schema } from "effect"
import { CustomPictures, toPicture } from "../src/domain/custom-picture.ts"
import { GalleryItems } from "../src/domain/gallery.ts"
import { PictureId } from "../src/domain/ids.ts"
import { StoredPreferences } from "../src/domain/preferences.ts"
import { ArtworkStore } from "../src/services/artwork-store.ts"
import { GalleryStore } from "../src/services/gallery-store.ts"
import { KeyValueStore } from "../src/services/key-value-store.ts"
import { MyStickers, MyStickerStore } from "../src/services/my-sticker-store.ts"
import { PictureCatalog } from "../src/services/picture-catalog.ts"
import { PreferencesStore } from "../src/services/preferences-store.ts"
import { ColoringBooks } from "../src/services/coloring-book-store.ts"
import { parsePageKey } from "../src/engine/coloring-book.ts"

const seeded = (entries: Readonly<Record<string, string>>) =>
  Layer.effect(
    KeyValueStore,
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      yield* Effect.forEach(Object.entries(entries), ([key, value]) => store.set(key, value), { discard: true })
      return store
    })
  ).pipe(Layer.provide(KeyValueStore.layerMemory()))

const run = <A, E>(
  entries: Readonly<Record<string, string>>,
  effect: Effect.Effect<A, E, ArtworkStore | GalleryStore | MyStickerStore | PictureCatalog | PreferencesStore>
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(
        Layer.mergeAll(
          ArtworkStore.layer,
          GalleryStore.layer,
          MyStickerStore.layer,
          PictureCatalog.layer,
          PreferencesStore.layer
        ).pipe(Layer.provide(seeded(entries)))
      )
    )
  )

const oldCustomPictures = [
  { id: "custom-svg", name: "Drawn", svg: "<path d='M0 0'/>", createdAt: 1 },
  { id: "custom-photo", name: "Photo", image: "data:image/png;base64,AAAA", createdAt: 2 },
  { id: "custom-both", name: "Both", svg: "<circle/>", image: "data:image/png;base64,BBBB", createdAt: 3 },
  { id: "custom-neither", name: "Neither", createdAt: 4 }
]

test("custom pictures stored before they had a kind still decode, with the svg winning as before", () => {
  const decoded = Schema.decodeUnknownSync(CustomPictures)(oldCustomPictures)
  assert.deepEqual(
    decoded.map((picture) => picture._tag),
    ["SvgPicture", "ImagePicture", "SvgPicture", "ImagePicture"]
  )
  const arts = decoded.map((picture) => decodeURIComponent(toPicture(picture).art))
  assert.ok(arts[0]?.includes("<path d='M0 0'/>"))
  assert.ok(arts[1]?.includes('<image href="data:image/png;base64,AAAA"'))
  assert.ok(arts[2]?.includes("<circle/>") && !arts[2].includes("BBBB"))
  assert.ok(arts[3]?.includes('<image href=""'))
})

test("custom pictures encode back to the stored shape without a kind", () => {
  const decoded = Schema.decodeUnknownSync(CustomPictures)(oldCustomPictures.slice(0, 2))
  assert.deepEqual(Schema.encodeSync(CustomPictures)(decoded), oldCustomPictures.slice(0, 2))
})

test("a stored custom picture list from before loads through the catalog", () =>
  run(
    { "custom-pictures": JSON.stringify(oldCustomPictures) },
    Effect.gen(function* () {
      const catalog = yield* PictureCatalog
      const pictures = yield* catalog.custom
      assert.deepEqual(
        pictures.map((picture) => [picture.id, picture.name, picture.version]),
        [
          ["custom-svg", "Drawn", "1"],
          ["custom-photo", "Photo", "2"],
          ["custom-both", "Both", "3"],
          ["custom-neither", "Neither", "4"]
        ]
      )
    })
  ))

const oldGallery = [
  { id: "4f9d3c1e-0000-4000-8000-000000000001", pictureId: "castle", name: "Royal Castle", savedAt: 5, image: "x" },
  {
    id: "4f9d3c1e-0000-4000-8000-000000000002",
    pictureId: "kaleidoscope",
    name: "Kaleidoscope",
    savedAt: 6,
    image: "y"
  }
]

test("gallery items stored with plain string ids decode and encode unchanged", () => {
  const decoded = Schema.decodeUnknownSync(GalleryItems)(oldGallery)
  assert.deepEqual(Schema.encodeSync(GalleryItems)(decoded), oldGallery)
})

test("a stored gallery from before lists and removes by id", () =>
  run(
    { gallery: JSON.stringify(oldGallery) },
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      const items = yield* gallery.list
      assert.deepEqual(items, oldGallery)
      const first = items[0]
      assert.ok(first !== undefined)
      yield* gallery.remove(first.id)
      assert.deepEqual(
        (yield* gallery.list).map((item) => item.pictureId),
        ["kaleidoscope"]
      )
    })
  ))

const oldStickers = [{ id: "my-sticker-1234", image: "data:image/png;base64,AAAA", madeAt: 7 }]

test("my stickers stored with plain string ids still load", () =>
  run(
    { "my-stickers": JSON.stringify(oldStickers) },
    Effect.gen(function* () {
      assert.deepEqual(yield* (yield* MyStickerStore).list, oldStickers)
      assert.deepEqual(Schema.encodeSync(MyStickers)(Schema.decodeUnknownSync(MyStickers)(oldStickers)), oldStickers)
    })
  ))

const oldPreferences = {
  mode: "sticker",
  ink: "#43a047",
  finish: "glitter",
  brushSize: 50,
  sticker: "my-sticker-1234",
  stickerSize: 210,
  sound: false,
  customColors: ["#123456", "#abcdef"],
  language: "hr"
}

test("preferences saved before inspire, voice, the bar, the colors tray and recent colors existed still load with their defaults", () =>
  run(
    { preferences: JSON.stringify(oldPreferences) },
    Effect.gen(function* () {
      const preferences = yield* (yield* PreferencesStore).load
      assert.deepEqual(preferences, {
        ...oldPreferences,
        inspire: false,
        voice: false,
        bar: true,
        tray: true,
        recentInks: []
      })
    })
  ))

test("preferences saved before the language was stored still decode", () => {
  const { language: _language, ...withoutLanguage } = oldPreferences
  const decoded = Schema.decodeUnknownSync(StoredPreferences)(withoutLanguage)
  assert.equal(decoded.language, undefined)
  assert.equal(decoded.sticker, "my-sticker-1234")
  assert.deepEqual(decoded.customColors, ["#123456", "#abcdef"])
})

test("saved artwork and art versions keyed by plain picture ids still load and are forgotten on change", () =>
  run(
    {
      "art-versions": JSON.stringify({ owl: "v1", castle: "v1" }),
      "paint:owl": "data:image/png;base64,OWL",
      "ink:castle": "data:image/png;base64,CASTLE"
    },
    Effect.gen(function* () {
      const artwork = yield* ArtworkStore
      const owlPicture = { id: PictureId.make("owl"), version: "v2" }
      const castlePicture = { id: PictureId.make("castle"), version: "v1" }
      assert.equal((yield* artwork.load(owlPicture.id)).paint, "data:image/png;base64,OWL")
      yield* artwork.forgetChanged([owlPicture, castlePicture])
      assert.equal((yield* artwork.load(owlPicture.id)).paint, null)
      assert.equal((yield* artwork.load(castlePicture.id)).ink, "data:image/png;base64,CASTLE")
    })
  ))

test("stored inks are checked as #rrggbb colors at the boundary, in either case", () => {
  const decode = Schema.decodeUnknownOption(StoredPreferences)
  assert.ok(Option.isSome(decode({ ...oldPreferences, ink: "#E53935" })))
  assert.ok(Option.isSome(decode({ ...oldPreferences, ink: "eraser" })))
  assert.ok(Option.isNone(decode({ ...oldPreferences, ink: "#invalid" })))
  assert.ok(Option.isNone(decode({ ...oldPreferences, customColors: ["#12"] })))
})

test("coloring books saved with plain string page keys decode and encode unchanged", () => {
  const books = [
    {
      id: "8d1c0c6e-0000-4000-8000-000000000003",
      title: "My book",
      childName: "Ana",
      cover: "gallery:4f9d3c1e-0000-4000-8000-000000000001",
      theme: "sunny",
      paper: "a4",
      belongsTo: true,
      pages: ["picture:castle", "gallery:4f9d3c1e-0000-4000-8000-000000000001", "picture:"],
      updatedAt: 9
    }
  ]
  const decoded = Schema.decodeUnknownSync(ColoringBooks)(books)
  assert.deepEqual(Schema.encodeSync(ColoringBooks)(decoded), books)
  assert.deepEqual(decoded[0]?.pages.map(parsePageKey), [
    { source: "picture", id: "castle" },
    { source: "gallery", id: "4f9d3c1e-0000-4000-8000-000000000001" },
    null
  ])
})
