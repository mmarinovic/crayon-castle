import assert from "node:assert/strict"
import { test } from "bun:test"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator, Story } from "@effect/ui/testing"
import { Effect } from "effect"
import type { Scope } from "effect"
import { Pictures } from "../src/catalog/pictures.ts"
import { toPicture } from "../src/domain/custom-picture.ts"
import { DefaultPreferences } from "../src/domain/preferences.ts"
import { LibraryPageNoDeps } from "../src/features/library/library-page.ts"
import { MixingLabPage } from "../src/features/mixing-lab/mixing-lab-page.ts"
import { TrackMosaicDrag } from "../src/board/gestures/piece-drag.ts"
import { ShapeMosaicPageNoDeps } from "../src/features/shape-mosaic/shape-mosaic-page.ts"
import { StudioPageNoDeps } from "../src/features/studio/studio-page.ts"
import { fill, textFor } from "../src/i18n/text.ts"
import { CustomPictureId } from "../src/domain/ids.ts"
import { rolled } from "./helpers.ts"

const text = textFor("en")
const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) => effect.pipe(Effect.scoped, Effect.runPromise)
const painted = { paint: "data:image/png;base64,AAAA", ink: null, stickers: null }

test("the Recent shelf shows every started picture, imported ones too", () =>
  run(
    Effect.gen(function* () {
      const builtIn = Pictures[0]
      assert.ok(builtIn !== undefined)
      const mine = toPicture({
        _tag: "SvgPicture",
        id: CustomPictureId.make("custom-dog"),
        name: "My dog",
        svg: "<svg/>",
        createdAt: 1
      })
      const s = yield* HtmlScene.make(LibraryPageNoDeps, {
        preferences: DefaultPreferences,
        theme: "mine",
        startTab: "pictures"
      })
      s.loaded("started", { [builtIn.id]: painted, [mine.id]: painted })
        .loaded("custom", [mine])
        .loaded("gallery", [])
        .loaded("daily", null)
        .loaded("hostFeatures", { canSave: true, canPrint: true })
      for (const name of ["My dog", builtIn.name]) {
        s.expect(HtmlLocator.role("button", { name: fill(text.strings.ui.colorPicture, { name }) })).toExist()
      }
      s.expect(Locator.text(text.strings.ui.noStarted)).toBeAbsent()
    })
  ))

test("the studio waits for its board and opens Start over from its menu", () =>
  run(
    Effect.gen(function* () {
      const picture = Pictures[0]
      assert.ok(picture !== undefined)
      const s = yield* Story.make(StudioPageNoDeps, { pictureId: picture.id, preferences: DefaultPreferences })
      s.loaded("picture", picture).loaded("hostFeatures", { canSave: true, canPrint: true }).loaded("myStickers", [])
      assert.equal(s.model.status, "loading")
      s.send({ _tag: "CompletedAttachBoard" })
      assert.equal(s.model.status, "ready")
      s.send({ _tag: "ToggledMenu" })
      assert.equal(s.model.menuOpen, true)
      s.send({ _tag: "ClickedStartOver" })
      assert.deepEqual([s.model.startOverOpen, s.model.menuOpen], [true, false])
    })
  ))

test("the mixing lab mixes drops and moves to the next challenge", () =>
  run(
    Effect.gen(function* () {
      const s = yield* Story.make(MixingLabPage, { preferences: { ...DefaultPreferences, sound: false } })
      assert.equal(s.model.level, 0)
      s.send({ _tag: "PickedMode", mode: "free" })
      s.send({ _tag: "AddedDrop", pigment: "red" })
      assert.equal(s.model.drops.red, 1)
      s.send({ _tag: "ClickedEmpty" })
      assert.equal(s.model.drops.red, 0)
      s.send({ _tag: "ClickedNext" })
      assert.equal(s.model.level, 1)
    })
  ))

test("the shape mosaic preview behind the ready card stays the same between renders", () =>
  run(
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(ShapeMosaicPageNoDeps, { preferences: DefaultPreferences })
      s.pipe(rolled(1)).loaded("progress", [])
      const first = JSON.stringify(s.root)
      s.loaded("voice", false)
      assert.equal(JSON.stringify(s.root), first)
      s.expectMount(TrackMosaicDrag({ board: "wide-1-playing" })).expectMount(
        TrackMosaicDrag({ board: "tall-1-playing" })
      )
    })
  ))
