import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { MoodIds, SceneIds, SceneStarts, StageLayers } from "../src/constants/mood-stage.ts"
import { oklabDistance, toOklab } from "../src/engine/oklab.ts"
import {
  abilitiesAt,
  composeStage,
  feelOf,
  fitPick,
  harmonize,
  lightingAt,
  moodAfter,
  moodMatch,
  moodOf,
  moodStars,
  moonAt,
  musicFor,
  nextScene,
  paintPick,
  paintWorld,
  pickColor,
  pickForPart,
  sameLook,
  snapScript,
  stageSvg,
  sunAt
} from "../src/engine/mood-stage.ts"
import type { StageLook } from "../src/engine/mood-stage.ts"
import { StairOutcomes } from "../src/engine/sneaky-shades.ts"
import { finishRound, newLevelSession } from "../src/engine/level-session.ts"

const config = AppConfig.moodStage

const look = (overrides: Partial<StageLook> = {}): StageLook => ({
  scene: "harbor",
  colors: SceneStarts.harbor,
  time: 0.1,
  depth: false,
  ...overrides
})

test("every stage builds shapes and an SVG picture", () => {
  for (const scene of SceneIds) {
    const stage = composeStage(look({ scene, colors: SceneStarts[scene] }), config.depthMix)
    assert.ok(stage.shapes.length > 4)
    const svg = stageSvg(stage, 100)
    assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"))
    assert.ok(!svg.includes("undefined") && !svg.includes("NaN"))
  }
})

test("the sun sets and the moon rises with the slider", () => {
  assert.ok(sunAt(0).visible && !moonAt(0).visible)
  assert.ok(!sunAt(1).visible && moonAt(1).visible)
  assert.ok(sunAt(0.6).y > sunAt(0.1).y)
  assert.equal(lightingAt(0).night, 0)
  assert.equal(lightingAt(1).night, 1)
  assert.equal(lightingAt(0.5).dusk, 1)
  const night = composeStage(look({ time: 1 }), config.depthMix)
  const day = composeStage(look({ time: 0 }), config.depthMix)
  assert.ok(night.shapes.some((shape) => shape.key === "night"))
  assert.ok(!day.shapes.some((shape) => shape.key === "night"))
  assert.ok(night.shapes.some((shape) => shape.key.startsWith("star")))
})

test("far away layers fade toward the sky when depth is on", () => {
  const plain = composeStage(look(), config.depthMix)
  const deep = composeStage(look({ depth: true }), config.depthMix)
  const hills = (stage: typeof plain) => stage.shapes.find((shape) => shape.key === "hills")?.fill ?? ""
  assert.ok(oklabDistance(hills(deep), SceneStarts.harbor.sky) < oklabDistance(hills(plain), SceneStarts.harbor.sky))
})

const hue = (hex: string) => {
  const lab = toOklab(hex)
  return (Math.atan2(lab.b, lab.a) * 180) / Math.PI
}

test("harmony rings keep the picked color and turn the others around the hue circle", () => {
  const colors = SceneStarts.mountain
  const free = harmonize(colors, "sky", "#3aa8f0", "free", config.harmonySpread)
  assert.equal(free.sky, "#3aa8f0")
  assert.equal(free.ground, colors.ground)
  const opposite = harmonize(colors, "sky", "#3aa8f0", "complementary", config.harmonySpread)
  assert.equal(opposite.sky, "#3aa8f0")
  const turn = Math.abs(((hue(opposite.ground) - hue("#3aa8f0") + 540) % 360) - 180)
  assert.ok(turn > 150, `turn ${turn}`)
  const mono = harmonize(colors, "ground", "#7bc950", "mono", config.harmonySpread)
  for (const layer of StageLayers) {
    const gap = Math.abs(((hue(mono[layer]) - hue("#7bc950") + 540) % 360) - 180)
    assert.ok(gap < 12, `${layer} gap ${gap}`)
  }
})

test("the land color paints the ground and a paler far layer", () => {
  const colors = paintWorld(SceneStarts.harbor, "#2f6b3a")
  assert.equal(colors.ground, "#2f6b3a")
  assert.ok(toOklab(colors.far).l > toOklab(colors.ground).l)
})

test("bright warm days feel happy and dark nights feel sleepy", () => {
  const happy = feelOf(
    look({ colors: { sky: "#ffd23f", far: "#ff9f1c", ground: "#ff7eb6", glow: "#ffd23f" }, time: 0 })
  )
  const sleepy = feelOf(
    look({ colors: { sky: "#1b1d4d", far: "#3d2c5c", ground: "#5b5fe0", glow: "#fff4d6" }, time: 1 })
  )
  assert.ok(moodMatch(happy, "happy") > moodMatch(happy, "sleepy"))
  assert.ok(moodMatch(sleepy, "sleepy") > moodMatch(sleepy, "happy"))
  assert.equal(moodStars(moodMatch(happy, "happy")), 3)
  for (const mood of MoodIds) {
    const stars = moodStars(moodMatch(happy, mood))
    assert.ok(stars >= 1 && stars <= 3)
  }
})

test("music follows the colors", () => {
  const warm = musicFor({ light: 0.8, chroma: 0.15, warmth: 0.7, night: 0 })
  const night = musicFor({ light: 0.3, chroma: 0.07, warmth: -0.3, night: 1 })
  const storm = musicFor({ light: 0.4, chroma: 0.02, warmth: -0.3, night: 0.2 })
  assert.equal(warm.scale, "major")
  assert.equal(warm.voice, "marimba")
  assert.ok(warm.tempo > night.tempo)
  assert.equal(night.voice, "musicBox")
  assert.equal(storm.voice, "cello")
  assert.ok(storm.rain > 0 && warm.rain === 0)
  assert.ok(warm.brightness > night.brightness)
})

test("tools grow with the level and the level climbs after finished shows", () => {
  assert.deepEqual(abilitiesAt(1).layers, ["sky", "world"])
  assert.equal(abilitiesAt(2).layers.length, 4)
  assert.ok(!abilitiesAt(3).harmony && abilitiesAt(4).harmony)
  assert.ok(abilitiesAt(5).script)
  const first = finishRound(newLevelSession, [], StairOutcomes.success, config.ladder)
  const second = finishRound(first.session, [], StairOutcomes.success, config.ladder)
  assert.equal(second.session.level, 2)
  assert.equal(second.move, "up")
})

test("looks compare by value", () => {
  assert.ok(sameLook(look(), look()))
  assert.ok(!sameLook(look(), look({ time: 0.5 })))
})

test("a seed picks a mood and the next mood is always a different one", () => {
  for (let seed = 1; seed < 40; seed++) {
    const mood = moodOf(seed)
    assert.ok(MoodIds.includes(mood))
    assert.notEqual(moodAfter(mood, seed + 1), mood)
  }
  assert.equal(moodOf(7), moodOf(7))
})

test("scenes cycle in order and wrap around", () => {
  assert.equal(nextScene("harbor"), "mountain")
  assert.equal(nextScene("deepSea"), "harbor")
})

test("the world pick reads and paints the ground and far hills together", () => {
  const colors = SceneStarts.harbor
  assert.equal(pickColor(colors, "world"), colors.ground)
  assert.equal(pickColor(colors, "glow"), colors.glow)
  assert.deepEqual(
    paintPick(colors, "world", "#336633", "triadic", 5, config.harmonySpread),
    paintWorld(colors, "#336633")
  )
})

test("harmony only recolors other layers once the level unlocks it", () => {
  const colors = SceneStarts.harbor
  const early = paintPick(colors, "sky", "#3366ff", "triadic", 1, config.harmonySpread)
  assert.deepEqual(early, { ...colors, sky: "#3366ff" })
  const late = paintPick(colors, "sky", "#3366ff", "triadic", 4, config.harmonySpread)
  assert.equal(late.sky, "#3366ff")
  assert.notEqual(late.ground, colors.ground)
})

test("a picked layer falls back to one the level offers", () => {
  assert.equal(fitPick("far", 1), "world")
  assert.equal(fitPick("sky", 1), "sky")
  assert.equal(fitPick("world", 3), "ground")
  assert.equal(fitPick("glow", 3), "glow")
})

test("tapping a part picks its layer, or nothing for a glow the level hides", () => {
  assert.equal(pickForPart("sky", 1), "sky")
  assert.equal(pickForPart("ground", 1), "world")
  assert.equal(pickForPart("glow", 1), null)
  assert.equal(pickForPart("far", 3), "far")
})

test("snapping keeps the last panels of the story", () => {
  assert.deepEqual(snapScript([1, 2], 3, 3), [1, 2, 3])
  assert.deepEqual(snapScript([1, 2, 3], 4, 3), [2, 3, 4])
})
