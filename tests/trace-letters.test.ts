import assert from "node:assert/strict"
import { test } from "bun:test"
import { TraceAlphabets, TraceDigits, TraceGlyphs } from "../src/constants/trace-letters.ts"
import {
  advanceProgress,
  directionAt,
  glyphStrokes,
  insideUnitBox,
  isNearPath,
  isStrokeDone,
  nextGlyph,
  partialPolyline,
  pointAt,
  projectOnPolyline,
  toTracePoints,
  traceMove,
  traceSetFor
} from "../src/engine/trace-letters.ts"
import { pathLength } from "../src/engine/geometry.ts"
import { LanguageCodes } from "../src/generated/locales.ts"
import { near } from "./helpers.ts"

const options = { tolerance: 0.08, lookahead: 0.18, backtrack: 0.03, step: 0.012 }
const line = toTracePoints([0.2, 0.5, 0.8, 0.5])
const corner = toTracePoints([0.2, 0.2, 0.2, 0.8, 0.8, 0.8])
test("every glyph of every language has at least one stroke", () => {
  for (const language of LanguageCodes) {
    for (const glyph of traceSetFor(language)) {
      assert.ok(glyphStrokes(glyph).length > 0, `${glyph} has no strokes`)
    }
  }
})

test("every stroke is a real line inside the unit box", () => {
  for (const [glyph, strokes] of Object.entries(TraceGlyphs)) {
    for (const flat of strokes) {
      const points = toTracePoints(flat)
      assert.equal(flat.length % 2, 0, glyph)
      assert.ok(points.length >= 2, `${glyph} has a stroke with one point`)
      assert.ok(insideUnitBox(points), `${glyph} leaves the unit box`)
      assert.ok(pathLength(points) > 0.05, `${glyph} has a tiny stroke`)
    }
  }
})

test("croatian adds its own letters, english does not", () => {
  const croatian = traceSetFor("hr")
  for (const letter of ["Č", "Ć", "Đ", "Š", "Ž"]) {
    assert.ok(croatian.includes(letter))
    assert.ok(!traceSetFor("en").includes(letter))
  }
  assert.equal(traceSetFor("en").length, 26 + TraceDigits.length)
  assert.deepEqual(Object.keys(TraceAlphabets).sort(), [...LanguageCodes].sort())
})

test("diacritics sit above the letter", () => {
  for (const letter of ["Č", "Ć", "Š", "Ž"]) {
    const marks = glyphStrokes(letter).at(-1) ?? []
    assert.ok(
      marks.every((point) => point.y < 0.2),
      letter
    )
  }
})

test("length, points and direction along a polyline", () => {
  near(pathLength(corner), 1.2)
  assert.deepEqual(pointAt(corner, 0.6), { x: 0.2, y: 0.8 })
  near(pointAt(corner, 0.9).x, 0.5)
  near(directionAt(corner, 0.1), Math.PI / 2)
  near(directionAt(corner, 0.9), 0)
  assert.deepEqual(partialPolyline(corner, 0), [])
  assert.equal(partialPolyline(corner, 0.9).length, 3)
})

test("projection finds the nearest point within a window", () => {
  const projection = projectOnPolyline(line, { x: 0.5, y: 0.55 })
  assert.ok(projection)
  near(projection.along, 0.3)
  near(projection.distance, 0.05)
  const windowed = projectOnPolyline(line, { x: 0.7, y: 0.5 }, 0, 0.2)
  assert.ok(windowed)
  near(windowed.along, 0.2)
})

test("progress grows when the finger stays near the path", () => {
  const progress = advanceProgress(line, 0, { x: 0.3, y: 0.53 }, options)
  near(progress, 0.1)
  assert.ok(isNearPath(line, { x: 0.5, y: 0.56 }, options.tolerance))
  assert.ok(!isNearPath(line, { x: 0.5, y: 0.7 }, options.tolerance))
})

test("drifting off pauses the progress without losing it", () => {
  const progress = advanceProgress(line, 0.3, { x: 0.6, y: 0.8 }, options)
  near(progress, 0.3)
})

test("progress never jumps ahead or back", () => {
  near(advanceProgress(line, 0, { x: 0.75, y: 0.5 }, options), 0)
  near(advanceProgress(line, 0.4, { x: 0.3, y: 0.5 }, options), 0.4)
})

test("a fast drag is followed along the way", () => {
  const progress = traceMove(line, 0, { x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 }, options)
  near(progress, 0.6)
  assert.ok(isStrokeDone(line, progress, 0.03))
  assert.ok(!isStrokeDone(line, 0.4, 0.03))
})

test("a stroke that crosses itself keeps its place", () => {
  const eight = glyphStrokes("8")[0] ?? []
  const total = pathLength(eight)
  let progress = 0
  let previous = null
  for (let step = 0; step <= 200; step++) {
    const point = pointAt(eight, (total * step) / 200)
    progress = traceMove(eight, progress, previous, point, options)
    previous = point
  }
  assert.ok(isStrokeDone(eight, progress, 0.03))
})

test("next glyph wraps around", () => {
  assert.equal(nextGlyph(["A", "B"], "A"), "B")
  assert.equal(nextGlyph(["A", "B"], "B"), "A")
})
