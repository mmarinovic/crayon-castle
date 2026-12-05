import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  advanceAnim,
  applyMatrix,
  copyMatrices,
  dollCut,
  foldPoint,
  foldScene,
  Folds,
  foldSpec,
  insideCut,
  isPaper,
  judgeCut,
  paperMask,
  pointInPolygon,
  punchCut,
  reflectAcross,
  remainingShare,
  squareBox,
  strokeToCut,
  unfoldFrames
} from "../src/engine/fold-and-snip.ts"
import type { Point } from "../src/engine/fold-and-snip.ts"

const near = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y) < 1e-6

const rules = { closeGap: 0.03, edgeGap: 0.02, samples: 40 }

const random = (seed: number) => {
  let state = seed
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648
    return state / 2_147_483_648
  }
}

test("reflecting twice gives the point back", () => {
  const axis = { a: { x: 0.5, y: 0 }, b: { x: 0.2, y: 1 } }
  const point = { x: 0.31, y: 0.77 }
  const mirror = reflectAcross(axis)
  assert.ok(near(applyMatrix(mirror, applyMatrix(mirror, point)), point))
})

test("folding a point lands it inside the folded wedge", () => {
  const next = random(7)
  for (const fold of Folds) {
    const spec = foldSpec(fold)
    for (let index = 0; index < 200; index++) {
      const point = { x: next(), y: next() }
      if (isPaper(fold, [], point)) {
        const folded = foldPoint(fold, point)
        const inside = pointInPolygon(folded, spec.wedge)
        const onEdge = Math.abs(folded.x - 0.5) < 1e-9 || Math.abs(folded.y - 0.5) < 1e-9
        assert.ok(inside || onEdge, `${fold} ${JSON.stringify(point)} -> ${JSON.stringify(folded)}`)
      }
    }
  }
})

test("every copy of the wedge folds back onto the wedge", () => {
  const next = random(11)
  for (const fold of Folds) {
    const spec = foldSpec(fold)
    const matrices = copyMatrices(spec)
    assert.equal(matrices.length, spec.copies.length)
    for (let index = 0; index < 60; index++) {
      const point = { x: next(), y: next() }
      const folded = foldPoint(fold, point)
      if (!pointInPolygon(folded, spec.wedge)) {
        continue
      }
      for (const matrix of matrices) {
        assert.ok(near(foldPoint(fold, applyMatrix(matrix, folded)), folded), fold)
      }
    }
  }
})

test("a snowflake has six wedges and an accordion four dolls", () => {
  assert.equal(foldSpec("snowflake").copies.length, 6)
  assert.equal(foldSpec("accordion").copies.length, 4)
  assert.equal(foldSpec("quarter").copies.length, 4)
  assert.equal(foldSpec("half").copies.length, 2)
})

test("unfolding starts folded and ends open", () => {
  for (const fold of Folds) {
    const spec = foldSpec(fold)
    const closed = unfoldFrames(spec, 0)
    assert.equal(closed.filter((frame) => frame.visible).length, 1)
    const open = unfoldFrames(spec, 1)
    assert.ok(open.every((frame) => frame.visible))
    const middle = unfoldFrames(spec, 0.5)
    assert.ok(middle.some((frame) => frame.visible))
  }
})

test("a hole punched on the fold shows up mirrored", () => {
  const cuts = [punchCut("circle", { x: 0.45, y: 0.3 }, 0.1)]
  assert.equal(isPaper("half", cuts, { x: 0.45, y: 0.3 }), false)
  assert.equal(isPaper("half", cuts, { x: 0.55, y: 0.3 }), false)
  assert.equal(isPaper("half", cuts, { x: 0.3, y: 0.3 }), true)
})

test("the unfolded paper is symmetric", () => {
  const cuts = [punchCut("heart", { x: 0.2, y: 0.25 }, 0.12), punchCut("star", { x: 0.4, y: 0.1 }, 0.1)]
  const size = 64
  const mask = paperMask("quarter", cuts, size)
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const here = mask[row * size + column]
      assert.equal(here, mask[row * size + (size - 1 - column)])
      assert.equal(here, mask[(size - 1 - row) * size + column])
    }
  }
})

test("a snowflake cut repeats around the middle", () => {
  const cuts = [punchCut("circle", { x: 0.5, y: 0.15 }, 0.08)]
  for (let index = 0; index < 6; index++) {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3
    const point = { x: 0.5 + Math.cos(angle) * 0.35, y: 0.5 + Math.sin(angle) * 0.35 }
    assert.equal(isPaper("snowflake", cuts, point), false, `wedge ${index}`)
  }
  assert.equal(isPaper("snowflake", cuts, { x: 0.5, y: 0.5 }), true)
})

test("a closed loop becomes a cut", () => {
  const loop = Array.from({ length: 30 }, (_, index) => {
    const angle = (2 * Math.PI * index) / 29
    return { x: 0.25 + Math.cos(angle) * 0.08, y: 0.5 + Math.sin(angle) * 0.08 }
  })
  const cut = strokeToCut(foldSpec("half").wedge, loop, rules)
  assert.ok(cut !== null)
  assert.equal(insideCut(cut, { x: 0.25, y: 0.5 }), true)
  assert.equal(insideCut(cut, { x: 0.45, y: 0.5 }), false)
})

test("an edge to edge snip cuts off the smaller piece", () => {
  const stroke = [
    { x: -0.02, y: 0.1 },
    { x: 0.1, y: 0.12 },
    { x: 0.2, y: 0.08 },
    { x: 0.3, y: -0.02 }
  ]
  const cut = strokeToCut(foldSpec("quarter").wedge, stroke, rules)
  assert.ok(cut !== null)
  assert.equal(insideCut(cut, { x: 0.03, y: 0.03 }), true)
  assert.equal(insideCut(cut, { x: 0.4, y: 0.4 }), false)
})

test("a short scribble in the middle is not a cut", () => {
  const stroke = [
    { x: 0.2, y: 0.5 },
    { x: 0.25, y: 0.52 },
    { x: 0.3, y: 0.5 }
  ]
  assert.equal(strokeToCut(foldSpec("half").wedge, stroke, rules), null)
})

test("the doll keeps a figure whose hands reach both folds", () => {
  const spec = foldSpec("accordion")
  const cuts = [dollCut()]
  assert.equal(isPaper("accordion", cuts, { x: 0.125, y: 0.37 }), true)
  assert.equal(isPaper("accordion", cuts, { x: 0.01, y: 0.445 }), true)
  assert.equal(isPaper("accordion", cuts, { x: 0.249, y: 0.445 }), true)
  assert.equal(isPaper("accordion", cuts, { x: 0.02, y: 0.33 }), false)
  assert.equal(isPaper("accordion", cuts, { x: 0.375, y: 0.37 }), true)
  const share = remainingShare(spec, cuts, 40)
  assert.ok(share > 0.15 && share < 0.6)
})

test("nothing cut leaves all the paper", () => {
  for (const fold of Folds) {
    assert.equal(remainingShare(foldSpec(fold), [], 30), 1)
  }
})

test("a cut must bite off some paper and leave enough behind", () => {
  const spec = foldSpec("half")
  const cutRules = { samples: 40, minPaper: 0.1, minBite: 0.002 }
  const hole = punchCut("circle", { x: 0.25, y: 0.5 }, 0.2)
  assert.equal(judgeCut(spec, [], hole, cutRules), "cut")
  assert.equal(judgeCut(spec, [hole], hole, cutRules), "missed")
  const everything = { rings: [spec.wedge] }
  assert.equal(judgeCut(spec, [], everything, cutRules), "keep")
})

test("folding zooms onto the wedge and unfolding opens it back out", () => {
  const spec = foldSpec("quarter")
  const boxes = { open: squareBox(spec.sheet, 0.05), folded: squareBox(spec.wedge, 0.1) }
  assert.deepEqual(foldScene(spec, boxes, "folding", 0, 0.2).box, boxes.open)
  assert.deepEqual(foldScene(spec, boxes, "folding", 1, 0.2).box, boxes.folded)
  assert.deepEqual(foldScene(spec, boxes, "unfolding", 0, 0.2).box, boxes.folded)
  assert.deepEqual(foldScene(spec, boxes, "unfolding", 1, 0.2).frames, unfoldFrames(spec, 1))
  assert.deepEqual(foldScene(spec, boxes, "folded", 0.5, 0.2), { frames: unfoldFrames(spec, 0), box: boxes.folded })
  assert.deepEqual(foldScene(spec, boxes, "open", 0.5, 0.2), { frames: unfoldFrames(spec, 1), box: boxes.open })
})

test("a long frame only moves the animation one capped step", () => {
  assert.equal(advanceAnim(0, 32, 320, 64), 0.1)
  assert.equal(advanceAnim(0, 1000, 640, 64), 0.1)
  assert.equal(advanceAnim(0.95, 64, 640, 64), 1)
})
