import assert from "node:assert/strict"
import type { Steps } from "@effect/ui/testing"
import { Effect, Layer } from "effect"
import type { Scope } from "effect"
import { RollSeed } from "../src/commands/roll-seed.ts"
import { DefaultPreferences } from "../src/domain/preferences.ts"
import type { Preferences } from "../src/domain/preferences.ts"
import { KeyValueStore } from "../src/services/key-value-store.ts"

export const near = (actual: number, expected: number, tolerance = 1e-6): void =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`)

export const runWithMemoryStore = <A, E, R>(
  effect: Effect.Effect<A, E, R | KeyValueStore>,
  layer: Layer.Layer<R, never, KeyValueStore>,
  capacity?: number
): Promise<A> =>
  Effect.runPromise(effect.pipe(Effect.provide(layer.pipe(Layer.provideMerge(KeyValueStore.layerMemory(capacity))))))

export const quietPreferences: Preferences = { ...DefaultPreferences, sound: false }

export const runStory = (story: Effect.Effect<void, never, Scope.Scope>): void => Effect.runSync(Effect.scoped(story))

export const rolled =
  (seed: number) =>
  <S extends Steps.Steps.Any>(s: S): S =>
    s.resolve(RollSeed, seed)
