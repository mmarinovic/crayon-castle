import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { SunsetSceneIds } from "../src/constants/sunset-sky.ts"
import {
  bandsFor,
  isSkyDone,
  makeSunset,
  paintBand,
  sceneAt,
  skyGradient,
  skyStops,
  sunsetLevel,
  sunsetSvg
} from "../src/engine/sunset-sky.ts"

const levels = AppConfig.sunsetSky.levels.length

test("each level has more or as many stripes as the one before, and every scene comes up", () => {
  for (let level = 2; level <= levels; level++) {
    assert.ok(sunsetLevel(level).bands >= sunsetLevel(level - 1).bands)
  }
  const scenes = new Set(Array.from({ length: 60 }, (_, seed) => sceneAt(seed)))
  assert.equal(scenes.size, SunsetSceneIds.length)
})

test("painting stripes fills the sky one stripe at a time", () => {
  const sunset = makeSunset(1, 3)
  const blank = bandsFor(sunset, [])
  assert.equal(blank.length, sunset.bands)
  assert.equal(isSkyDone(sunset, blank), false)
  const one = paintBand(sunset, blank, 1, "pink")
  assert.deepEqual(
    one,
    blank.map((_, index) => (index === 1 ? "pink" : null))
  )
  const all = blank.reduce<ReadonlyArray<string | null>>(
    (fills, _, index) => paintBand(sunset, fills, index, "gold"),
    one
  )
  assert.equal(isSkyDone(sunset, all), true)
  assert.deepEqual(paintBand(sunset, all, 9, "blue"), all)
})

test("painted stripes blend at their middles, top to bottom", () => {
  const stops = skyStops(["#111111", null, "#333333", "#444444"])
  assert.deepEqual(stops, [
    { color: "#111111", offset: 12.5 },
    { color: "#333333", offset: 62.5 },
    { color: "#444444", offset: 87.5 }
  ])
  assert.equal(skyGradient([]), null)
  assert.equal(skyGradient(skyStops(["#111111"])), "#111111")
  assert.equal(skyGradient(stops), "linear-gradient(to bottom, #111111 12.5%, #333333 62.5%, #444444 87.5%)")
})

test("the saved picture has the sky stops, the sun and the land", () => {
  const sunset = makeSunset(2, 8)
  const svg = sunsetSvg(
    sunset,
    ["#111111", "#222222", "#333333", "#444444"],
    { land: "#000000", lights: "#FFFF00", sun: "#FFFFFF" },
    500
  )
  assert.equal(svg.match(/<stop /g)?.length, 4)
  assert.match(svg, /<circle [^>]*fill="#FFFFFF"/)
  assert.match(svg, /width="500"/)
})
