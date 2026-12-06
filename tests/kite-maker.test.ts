import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { BowInks, KiteInks, KiteShapeIds } from "../src/constants/kite-maker.ts"
import { partSvg } from "../src/engine/svg-parts.ts"
import { polygonArea } from "../src/engine/geometry.ts"
import {
  addBow,
  allPainted,
  blankPanels,
  canFly,
  flightAt,
  flightDone,
  drawKite,
  kiteOutline,
  kitePanels,
  kiteSvg,
  paintPanel,
  removeBow
} from "../src/engine/kite-maker.ts"

test("each kite's panels cover its whole outline", () => {
  for (const shape of KiteShapeIds) {
    const panels = kitePanels(shape)
    assert.ok(panels.length >= 3)
    const covered = panels.reduce((sum, panel) => sum + polygonArea(panel), 0)
    assert.ok(Math.abs(covered - polygonArea(kiteOutline(shape))) < 1e-6, shape)
  }
})

test("a kite flies once every panel is painted and its tail has a bow", () => {
  let panels = blankPanels("delta")
  assert.equal(allPainted(panels), false)
  panels = panels.reduce((done, _, index) => paintPanel(done, index, { color: "blue", pattern: "dots" }), panels)
  assert.equal(allPainted(panels), true)
  assert.equal(canFly(panels, []), false)
  assert.equal(canFly(panels, ["pink"]), true)
  let bows = addBow([], "sun")
  for (let index = 0; index < AppConfig.kiteMaker.maxBows + 2; index++) {
    bows = addBow(bows, "mint")
  }
  assert.equal(bows.length, AppConfig.kiteMaker.maxBows)
  assert.equal(removeBow(bows).length, AppConfig.kiteMaker.maxBows - 1)
  assert.deepEqual(removeBow([]), [])
})

test("the kite climbs into the sky with each gust and stays in view", () => {
  assert.deepEqual(flightAt(0), { x: 50, y: 78, tilt: 0 })
  for (let gust = 1; gust <= AppConfig.kiteMaker.gusts; gust++) {
    const flight = flightAt(gust)
    assert.ok(flight.x >= 25 && flight.x <= 75)
    assert.ok(flight.y >= 15 && flight.y < 78)
    assert.ok(Math.abs(flight.tilt) <= 15)
  }
  assert.ok(flightAt(3).y < flightAt(1).y)
  assert.equal(flightDone(AppConfig.kiteMaker.gusts - 1), false)
  assert.equal(flightDone(AppConfig.kiteMaker.gusts), true)
})

test("the saved kite carries its painted panels, patterns and bows", () => {
  const look = {
    shape: "delta",
    panels: [
      { color: "orange", pattern: "plain" },
      { color: "green", pattern: "zigzag" },
      { color: "purple", pattern: "dots" }
    ],
    bows: ["sun", "grape"],
    tail: true,
    gust: 6
  } as const
  const svg = kiteSvg(look, 800)
  assert.match(svg, /^<svg [^>]*width="800" height="800"/)
  for (const ink of [KiteInks.orange, KiteInks.green, KiteInks.purple, BowInks.sun, BowInks.grape]) {
    assert.ok(svg.includes(ink), ink)
  }
  assert.ok(svg.includes('id="saved-zigzag"'))
  assert.ok(svg.includes("url(#saved-dots)"))
  const drawing = drawKite(look, "saved")
  for (const part of [...drawing.panels.flat(), ...drawing.frame]) {
    assert.ok(svg.includes(partSvg(part)))
  }
  assert.equal(drawing.bows.length, 2)
  assert.equal(drawKite({ ...look, tail: false }, "bench").bows.length, 0)
})
