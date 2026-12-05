import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { isOdd, makeOddRound, oddLevel } from "../src/engine/odd-one-out.ts"
import type { OddItem, OddTrait } from "../src/engine/odd-one-out.ts"

const levels = AppConfig.oddOneOut.levels.length

const valueOf = (item: OddItem, trait: OddTrait): string =>
  trait === "color" ? item.color : trait === "shape" ? item.shape : item.size

const uniques = (items: ReadonlyArray<OddItem>, trait: OddTrait): ReadonlyArray<number> =>
  items.flatMap((item, index) =>
    items.filter((other) => valueOf(other, trait) === valueOf(item, trait)).length === 1 ? [index] : []
  )

test("exactly one item stands out, and only by the round's trait", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 60; seed++) {
      const round = makeOddRound(level, seed)
      assert.equal(round.items.length, oddLevel(level).count)
      assert.ok(oddLevel(level).traits.includes(round.trait))
      assert.deepEqual(uniques(round.items, round.trait), [round.odd], `level ${level} seed ${seed}`)
      for (const trait of ["color", "shape", "size"] as const) {
        if (trait !== round.trait) {
          assert.deepEqual(uniques(round.items, trait), [], `level ${level} seed ${seed} ${trait}`)
        }
      }
    }
  }
})

test("only the odd one counts, and rounds repeat for the same seed", () => {
  const round = makeOddRound(6, 30)
  assert.equal(isOdd(round, round.odd), true)
  assert.equal(isOdd(round, (round.odd + 1) % round.items.length), false)
  assert.deepEqual(makeOddRound(6, 30), round)
})
