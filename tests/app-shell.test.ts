import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import type { Scope } from "effect"
import { AppNoDeps, SavePreferences, SetDocumentLanguage } from "../src/app.ts"
import { DefaultPreferences } from "../src/domain/preferences.ts"
import { CastleEvents } from "../src/features/castle/castle-message.ts"
import { NavEvents } from "../src/features/castle/castle-nav-message.ts"
import { CastleNavNoDeps } from "../src/features/castle/castle-nav.ts"
import { CastlePage } from "../src/features/castle/castle-page.ts"
import { textFor } from "../src/i18n/text.ts"
import { AppRoute } from "../src/routes.ts"

const text = textFor("en")
const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) => effect.pipe(Effect.scoped, Effect.runPromise)

test("the app starts on its route and follows route changes", () =>
  run(
    Effect.gen(function* () {
      const s = yield* Story.make(AppNoDeps, { initialPreferences: DefaultPreferences, route: AppRoute.Home() })
      assert.equal(s.model.route._tag, "Home")
      const room = AppRoute.Room({ params: { room: "paint" } })
      s.send({ _tag: "ChangedRoute", route: room })
      assert.deepEqual(s.model.route, room)
    })
  ))

test("the app saves a new language and voice choice", () =>
  run(
    Effect.gen(function* () {
      const s = yield* Story.make(AppNoDeps, { initialPreferences: DefaultPreferences, route: AppRoute.Home() })
      s.send({ _tag: "RequestedLanguage", language: "hr" })
        .expectExact(SavePreferences, SetDocumentLanguage)
        .resolve(SetDocumentLanguage, Component.noop)
      assert.equal(s.model.preferences.language, "hr")
      s.send({ _tag: "RequestedVoice", voice: true })
        .expectHas(SavePreferences)
        .resolve(SavePreferences, Component.noop)
      assert.equal(s.model.preferences.voice, true)
      s.send({ _tag: "RequestedBar", bar: false }).expectHas(SavePreferences).resolve(SavePreferences, Component.noop)
      assert.equal(s.model.preferences.bar, false)
    })
  ))

test("the phone bar and the wide-screen tab bar both lead to Settings", () =>
  run(
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CastleNavNoDeps, {
        language: "en",
        voice: false,
        sound: true,
        bar: true,
        place: "castle",
        app: null
      })
      s.loaded("installState", "unavailable")
      const settings = HtmlLocator.role("button", { name: text.strings.ui.settings })
      assert.equal(s.all(settings).length, 2)
      s.click(HtmlLocator.role("button", { name: text.strings.rooms.paint.name }))
      s.emitted(NavEvents.Opened({ route: AppRoute.Room({ params: { room: "paint" } }) }))
    })
  ))

test("the castle home lists the rooms and opens the one tapped", () =>
  run(
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CastlePage, { language: "en", room: null })
      s.expect(HtmlLocator.role("heading", { name: text.strings.ui.castleTitle })).toExist()
      s.click(HtmlLocator.role("button", { name: text.strings.rooms.draw.name }))
      s.emitted(CastleEvents.Opened({ route: AppRoute.Room({ params: { room: "draw" } }) }))
    })
  ))
