import assert from "node:assert/strict"
import { test } from "bun:test"
import { Effect, Exit, Scope } from "effect"
import { PaintToys } from "../src/services/paint-toys.ts"
import type { PaintToy } from "../src/services/paint-toys.ts"

const fakeToy = (log: Array<string>, name: string): PaintToy => ({
  configure: () => undefined,
  undo: () => log.push(`${name} undo`),
  clear: () => log.push(`${name} clear`),
  compose: () => {
    throw new Error("not drawn in tests")
  },
  destroy: () => log.push(`${name} destroyed`)
})

test("closing an old toy after a new one mounted keeps the new one attached", () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const toys = yield* PaintToys
      const log: Array<string> = []
      const first = yield* Scope.make()
      const second = yield* Scope.make()
      yield* toys.attach(() => fakeToy(log, "first")).pipe(Scope.provide(first))
      yield* toys.attach(() => fakeToy(log, "second")).pipe(Scope.provide(second))
      yield* Scope.close(first, Exit.void)
      yield* toys.undo
      yield* Scope.close(second, Exit.void)
      yield* toys.undo
      assert.deepEqual(log, ["first destroyed", "second undo", "second destroyed"])
    }).pipe(Effect.provide(PaintToys.layer))
  ))
