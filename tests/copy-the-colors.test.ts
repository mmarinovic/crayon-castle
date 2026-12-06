import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { CopyDrawings, CopyPictureIds, FamilyShades } from "../src/constants/copy-the-colors.ts"
import { copyFits, copyLevel, isCopyDone, makeCopyRound, pictureAt, targetOf } from "../src/engine/copy-the-colors.ts"

const levels = AppConfig.copyTheColors.levels.length

test("every picture draws each of its areas exactly once", () => {
  for (const picture of CopyPictureIds) {
    const drawing = CopyDrawings[picture]
    assert.deepEqual([...drawing.draw].sort(), drawing.areas.map((area) => area.id).sort())
  }
})

test("a round opens the level's areas, colors every area with a crayon on offer, and pairs similar shades", () => {
  for (let level = 1; level <= levels; level++) {
    const spec = copyLevel(level)
    for (let seed = 1; seed <= 30; seed++) {
      const round = makeCopyRound(level, seed, seed % 3)
      assert.equal(round.open.length, spec.areas)
      assert.equal(round.crayons.length, spec.crayons)
      for (const area of CopyDrawings[round.picture].areas) {
        const color = targetOf(round, area.id)
        assert.ok(color !== null && round.crayons.includes(color), `level ${level} seed ${seed} ${area.id}`)
      }
      const pairs = Object.values(FamilyShades).filter(([dark, light]) =>
        [dark, light].every((shade) => round.open.some((area) => targetOf(round, area) === shade))
      )
      assert.ok(pairs.length >= Math.min(spec.near, Math.floor(spec.areas / 2)), `level ${level} seed ${seed}`)
    }
  }
})

test("a session shows each picture once before any repeats", () => {
  const seen = [0, 1, 2].map((round) => pictureAt(42, round))
  assert.equal(new Set(seen).size, CopyPictureIds.length)
})

test("only the example's color fits, and the copy is done when every open area is painted", () => {
  const round = makeCopyRound(5, 11, 0)
  const area = round.open[0]
  assert.ok(area !== undefined)
  const color = targetOf(round, area)
  assert.ok(color !== null)
  assert.equal(copyFits(round, area, color), true)
  assert.equal(copyFits(round, area, color === "red" ? "lightRed" : "red"), false)
  assert.equal(isCopyDone(round, round.open.slice(1)), false)
  assert.equal(isCopyDone(round, round.open), true)
  assert.deepEqual(makeCopyRound(5, 11, 0), round)
})
