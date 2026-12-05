import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { MixChallenges } from "../src/constants/mixing.ts"
import { MaxPaintDrops, PaintCorners } from "../src/constants/palette.ts"

const search = {
  limit: MaxPaintDrops,
  lookahead: AppConfig.mixingLab.hintLookahead,
  matchDistance: AppConfig.mixingLab.matchDistance
}
import { addDrop, colorDistance, mixPaint, nextStep, NoDrops } from "../src/engine/mix.ts"
import type { Drops } from "../src/engine/mix.ts"

const targetOf = (recipe: Partial<Drops>): string => {
  const color = mixPaint({ ...NoDrops, ...recipe }, PaintCorners)
  assert.ok(color)
  return color
}

test("a color is no distance from itself and far from its opposite", () => {
  assert.equal(colorDistance("#ff8c14", "#ff8c14"), 0)
  assert.ok(Math.abs(colorDistance("#000000", "#ffffff") - 1) < 1e-9)
})

test("following the hints from an empty pot always reaches the target", () => {
  for (const challenge of MixChallenges) {
    const target = targetOf(challenge.recipe)
    let drops = NoDrops
    for (let step = 0; step < MaxPaintDrops; step++) {
      if (
        colorDistance(mixPaint(drops, PaintCorners) ?? PaintCorners.white, target) < AppConfig.mixingLab.matchDistance
      ) {
        break
      }
      const hint = nextStep(drops, target, PaintCorners, search)
      assert.notEqual(hint, "empty", challenge.id)
      if (hint !== "empty") {
        drops = addDrop(drops, hint, MaxPaintDrops)
      }
    }
    const reached = colorDistance(mixPaint(drops, PaintCorners) ?? PaintCorners.white, target)
    assert.ok(reached < AppConfig.mixingLab.matchDistance, `${challenge.id} ended ${reached.toFixed(3)} away`)
  }
})

test("a pot that went too far says to empty it", () => {
  const target = targetOf({ yellow: 1 })
  const full = { ...NoDrops, black: MaxPaintDrops }
  assert.equal(nextStep(full, target, PaintCorners, search), "empty")
})

test("every challenge is a different color", () => {
  const targets = MixChallenges.map((challenge) => targetOf(challenge.recipe))
  for (const [index, color] of targets.entries()) {
    for (const other of targets.slice(index + 1)) {
      assert.ok(colorDistance(color, other) > AppConfig.mixingLab.matchDistance)
    }
  }
})
