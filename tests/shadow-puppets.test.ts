import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  Blue,
  Green,
  Red,
  White,
  boxOf,
  castPoint,
  castShadow,
  dealMatch,
  dealSideQuestion,
  dealSizeQuestion,
  densify,
  isMatch,
  lampAt,
  lampFrom,
  lampNorm,
  lampPoint,
  matchError,
  mixLight,
  partOutline,
  poseAt,
  poseFrom,
  poseNorm,
  puppetPoint,
  shadowLight,
  shadowSide,
  sizeChange,
  tallness,
  wallScale
} from "../src/engine/shadow-puppets.ts"
import {
  blockedMark,
  dealChallenge,
  dragScene,
  easeInOut,
  glideScene,
  goalOf,
  grabAt,
  movable,
  reached,
  shadowOf,
  showLamps,
  toggleLight
} from "../src/engine/shadow-puppets.ts"
import type { Arena, Challenge, ChallengeSpec, Lamp, Limits, Pose, Stage } from "../src/engine/shadow-puppets.ts"
import { AppConfig } from "../src/config.ts"
import { seededRandom } from "../src/engine/random.ts"
import type { Point } from "../src/engine/geometry.ts"
import { near } from "./helpers.ts"
import { PuppetIds } from "../src/constants/shadow-puppets.ts"
import { arenaOf, outlineOf } from "../src/features/shadow-puppets/shadow-puppets-message.ts"

const stage: Stage = { width: 1000, height: 700, wallBase: 430, lampDepth: 250 }
const limits: Limits = { lampLow: 40, lampHigh: 600, near: 30, far: 200, side: 60 }
const post: ReadonlyArray<Point> = [
  { x: -10, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 100 },
  { x: -10, y: 100 }
]

test("a lamp at puppet height casts the top straight back onto the wall, scaled by distance", () => {
  const pose: Pose = { x: 500, depth: 125 }
  const lamp: Lamp = { x: 500, height: 100 }
  const top = castPoint(stage, lamp, pose, { x: 10, y: 100 })
  assert.equal(top.surface, "wall")
  near(wallScale(stage, pose), 2)
  near(top.x, 520)
  near(top.y, stage.wallBase - 100)
})

test("the feet always cast onto the floor right under the puppet", () => {
  const pose: Pose = { x: 400, depth: 80 }
  const feet = castPoint(stage, { x: 700, height: 300 }, pose, { x: 0, y: 0 })
  assert.equal(feet.surface, "floor")
  near(feet.x, 400)
  near(feet.y, stage.wallBase + 80)
  const drawn = puppetPoint(stage, pose, { x: 0, y: 0 })
  near(drawn.x, feet.x)
  near(drawn.y, feet.y)
})

test("the shadow grows as the puppet moves toward the lamp", () => {
  const lamp: Lamp = { x: 500, height: 60 }
  const far = tallness(castShadow(stage, lamp, { x: 500, depth: 40 }, densify(post, 10)))
  const near = tallness(castShadow(stage, lamp, { x: 500, depth: 200 }, densify(post, 10)))
  assert.ok(near > far * 2, `${near} should be much taller than ${far}`)
  assert.equal(sizeChange(stage, { x: 0, depth: 40 }, { x: 0, depth: 200 }), "bigger")
  assert.equal(sizeChange(stage, { x: 0, depth: 200 }, { x: 0, depth: 40 }), "smaller")
})

test("the shadow moves to the other side of the lamp", () => {
  const pose: Pose = { x: 500, depth: 100 }
  assert.equal(shadowSide(stage, { x: 200, height: 120 }, pose, post), "right")
  assert.equal(shadowSide(stage, { x: 800, height: 120 }, pose, post), "left")
})

test("a high lamp lays a stretched shadow along the floor", () => {
  const pose: Pose = { x: 500, depth: 150 }
  const outline = densify(post, 10)
  const high = castShadow(stage, { x: 500, height: 200 }, pose, outline)
  const low = castShadow(stage, { x: 500, height: 50 }, pose, outline)
  assert.ok(high.some((point) => point.surface === "floor"))
  const onWall = (points: typeof high) => points.filter((point) => point.surface === "wall").length
  assert.ok(onWall(low) > onWall(high))
})

test("cast points meet at the seam between floor and wall", () => {
  const pose: Pose = { x: 500, depth: 120 }
  const points = castShadow(stage, { x: 300, height: 180 }, pose, densify(post, 1))
  points.forEach((point, index) => {
    const next = points[index + 1]
    if (next !== undefined && next.surface !== point.surface) {
      assert.ok(Math.abs(next.y - point.y) < 20, "no jump across the seam")
    }
  })
})

test("densify splits long edges and keeps the corners", () => {
  const dense = densify(post, 25)
  assert.equal(dense.length, 1 + 4 + 1 + 4)
  assert.deepEqual(dense[0], { x: -10, y: 0 })
})

test("dragging maps the screen back to lamp and puppet places, inside the limits", () => {
  const lamp = lampFrom(stage, { x: 250, y: 400 }, limits)
  assert.deepEqual(lampPoint(stage, lamp), { x: 250, y: 400 })
  assert.deepEqual(lampFrom(stage, { x: -50, y: 9999 }, limits), { x: 60, height: 40 })
  assert.deepEqual(poseFrom(stage, { x: 500, y: stage.wallBase + 90 }, limits), { x: 500, depth: 90 })
  assert.equal(poseFrom(stage, { x: 500, y: 0 }, limits).depth, 30)
})

test("a shadow matches itself and not a moved one", () => {
  const pose: Pose = { x: 500, depth: 100 }
  const outline = densify(post, 10)
  const target = castShadow(stage, { x: 300, height: 150 }, pose, outline)
  assert.equal(matchError(target, target), 0)
  assert.ok(isMatch(castShadow(stage, { x: 305, height: 152 }, pose, outline), target, 0.1))
  assert.ok(!isMatch(castShadow(stage, { x: 750, height: 150 }, pose, outline), target, 0.1))
  assert.equal(matchError([], target), Number.POSITIVE_INFINITY)
})

test("colored lamps leave the other lamps' light in each shadow", () => {
  assert.equal(mixLight([Red, Green]), Red | Green)
  assert.equal(shadowLight([Red, Green], 0), Green)
  assert.equal(shadowLight([Red, Green, Blue], 1), Red | Blue)
  assert.equal(shadowLight([White], 0), 0)
})

test("questions always have the answer the projection gives", () => {
  for (let seed = 1; seed < 60; seed++) {
    const random = seededRandom(seed)
    const pose: Pose = { x: 500, depth: 110 }
    const side = dealSideQuestion(stage, pose, limits, post, random)
    assert.equal(shadowSide(stage, side.to, pose, post), side.answer)
    assert.notEqual(shadowSide(stage, side.from, pose, post), side.answer)
    const size = dealSizeQuestion(stage, 500, limits, random)
    assert.equal(sizeChange(stage, size.from, size.to), size.answer)
    const start = { lamp: { x: 500, height: 200 }, pose }
    const target = dealMatch(stage, start, "lampSide", limits, random)
    assert.equal(target.lamp.height, 200)
    assert.equal(target.pose.depth, 110)
    assert.ok(target.lamp.x >= limits.side && target.lamp.x <= stage.width - limits.side)
    const moved = dealMatch(stage, start, "all", limits, random)
    assert.ok(moved.pose.depth >= limits.near && moved.pose.depth <= limits.far)
  }
})

test("a box wraps every point", () => {
  assert.deepEqual(boxOf(post), { left: -10, right: 10, top: 0, bottom: 100 })
})

test("ellipse parts trace their outline and polygons keep their corners", () => {
  const ring = partOutline({ kind: "ellipse", cx: 0, cy: 50, rx: 20, ry: 10, turn: 0 }, 5)
  assert.ok(ring.length >= 12)
  ring.forEach((point) => near((point.x / 20) ** 2 + ((point.y - 50) / 10) ** 2, 1, 1e-9))
  assert.deepEqual(partOutline({ kind: "poly", points: post }, 1000), post)
})

test("normalized places survive a round trip through any stage", () => {
  const back = lampNorm(stage, limits, lampAt(stage, limits, { x: 0.3, height: 0.6 }))
  near(back.x, 0.3)
  near(back.height, 0.6)
  const again = poseNorm(stage, limits, poseAt(stage, limits, { x: 0.8, depth: 0.25 }))
  near(again.x, 0.8)
  near(again.depth, 0.25)
  assert.deepEqual(lampAt(stage, limits, { x: 2, height: -1 }), { x: 940, height: 40 })
})

const rules = AppConfig.shadowPuppets
const arena: Arena = { stage, limits }
const tall = densify(post, 10)
const spec = (kind: ChallengeSpec["kind"], lamps = 1, move: ChallengeSpec["move"] = "all"): ChallengeSpec => ({
  kind,
  move,
  tolerance: 0.1,
  lamps
})
const deal = (wanted: ChallengeSpec, seed = 3): Challenge =>
  dealChallenge(wanted, arena, tall, rules.challenges, seededRandom(seed))

test("giant and tiny challenges start from fixed spots with one white lamp", () => {
  const giant = deal(spec("giant"))
  assert.deepEqual(giant.lamps, [{ ...rules.challenges.giant.lamp, light: White }])
  assert.deepEqual(giant.pose, rules.challenges.giant.pose)
  assert.equal(deal(spec("tiny")).pose.depth, rules.challenges.tiny.pose.depth)
})

test("side and size questions glide toward an answer the engine knows", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const side = deal(spec("side"), seed)
    assert.ok(side.toLamp !== null)
    assert.ok(side.choices.includes(side.answer))
    const size = deal(spec("size"), seed)
    assert.ok(size.toPose !== null)
    assert.ok(rules.challenges.size.spots.some((spot) => spot === size.lamps[0]?.x))
    assert.ok(["bigger", "smaller"].includes(size.answer))
  }
})

test("a match challenge has a target and the same deal for the same seed", () => {
  const match = deal(spec("match", 1, "lampSide"), 9)
  assert.ok(match.target !== null)
  assert.deepEqual(match, deal(spec("match", 1, "lampSide"), 9))
  assert.equal(match.pose.depth, rules.challenges.match.depth)
  assert.equal(deal(spec("match", 1, "all"), 9).pose.depth, rules.challenges.match.depthAll)
})

test("a color challenge blocks one lamp and offers the mixed light as an answer", () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const pair = deal(spec("color", 2), seed)
    assert.equal(pair.lamps.length, 2)
    assert.equal(
      pair.answer,
      String(
        shadowLight(
          pair.lamps.map((lamp) => lamp.light),
          pair.blocked
        )
      )
    )
    assert.ok(pair.choices.includes(pair.answer))
    const trio = deal(spec("color", 3), seed)
    assert.deepEqual(
      trio.lamps.map((lamp) => lamp.light),
      [Red, Green, Blue]
    )
    assert.ok(trio.blocked === 0 || trio.blocked === 2)
    assert.deepEqual(trio.pose, rules.challenges.color.trioPose)
  }
})

test("the scene glides from the start to the answer with an eased step", () => {
  near(easeInOut(0), 0)
  near(easeInOut(0.5), 0.5)
  near(easeInOut(1), 1)
  const side = deal(spec("side"))
  const start = { lamps: side.lamps, pose: side.pose }
  assert.deepEqual(glideScene(start, side, 0), start)
  const end = glideScene(start, side, 2)
  near(end.lamps[0]?.x ?? 0, side.toLamp?.x ?? 1)
})

test("a giant goal is the shadow with the puppet near the lamp and a tiny goal depends on the puppet", () => {
  const giant = deal(spec("giant"))
  const lamp = giant.lamps[0] ?? { x: 0.5, height: 0, light: White }
  const close = shadowOf(arena, lamp, { x: giant.pose.x, depth: rules.giantDepth }, tall)
  assert.equal(goalOf(arena, giant, tall, rules)?.y, boxOf(close).top)
  assert.ok((goalOf(arena, giant, tall, rules)?.y ?? 0) < stage.wallBase)
  assert.equal(goalOf(arena, deal(spec("tiny")), tall, rules)?.y, stage.wallBase - 100 * rules.tinyHeight)
  assert.equal(goalOf(arena, deal(spec("match", 1, "all")), tall, rules), null)
})

test("every puppet can reach the giant goal from the starting lamp in both layouts", () => {
  for (const layout of ["wide", "tall"] as const) {
    for (const puppet of PuppetIds.keys()) {
      const outline = outlineOf(puppet, layout)
      const giant = deal(spec("giant"))
      const at = (depth: number) =>
        reached(arenaOf(layout), { lamps: giant.lamps, pose: { x: giant.pose.x, depth } }, outline, giant, rules)
      assert.equal(at(1), true)
      assert.equal(at(giant.pose.depth), false)
    }
  }
})

test("the giant goal is reached with the puppet by the lamp, not far away from it", () => {
  const giant = deal(spec("giant"))
  const lamps = [{ x: 0.5, height: 0, light: White }]
  assert.equal(reached(arena, { lamps, pose: { x: 0.5, depth: 1 } }, tall, giant, rules), true)
  assert.equal(reached(arena, { lamps, pose: { x: 0.5, depth: 0 } }, tall, giant, rules), false)
  const match = deal(spec("match", 1, "all"))
  const target = match.target ?? { lamp: { x: 0, height: 0 }, pose: { x: 0, depth: 0 } }
  assert.equal(
    reached(arena, { lamps: [{ ...target.lamp, light: White }], pose: target.pose }, tall, match, rules),
    true
  )
})

test("what can be dragged depends on the challenge", () => {
  assert.deepEqual(movable("show", null), { lamp: true, puppet: true })
  assert.deepEqual(movable("idle", deal(spec("giant"))), { lamp: false, puppet: false })
  assert.deepEqual(movable("active", deal(spec("giant"))), { lamp: true, puppet: true })
  assert.deepEqual(movable("active", deal(spec("match", 1, "lamp"))), { lamp: true, puppet: false })
  assert.deepEqual(movable("active", deal(spec("color", 2))), { lamp: false, puppet: false })
})

test("a press grabs the nearest lamp, then the puppet, else pulls the lamp over", () => {
  const scene = { lamps: [{ x: 0, height: 0.5, light: White }], pose: { x: 0.5, depth: 0.5 } }
  const both = { lamp: true, puppet: true }
  const lamp = lampPoint(stage, lampAt(stage, limits, scene.lamps[0] ?? { x: 0, height: 0 }))
  const grabbing = { grabPad: rules.grabPad, grabRadius: rules.grabRadius }
  assert.deepEqual(grabAt(arena, scene, tall, both, lamp, grabbing), {
    grab: { _tag: "Lamp", index: 0, dx: 0, dy: 0 },
    jump: false
  })
  const feet = puppetPoint(stage, poseAt(stage, limits, scene.pose), { x: 0, y: 0 })
  assert.equal(grabAt(arena, scene, tall, both, { x: feet.x, y: feet.y - 20 }, grabbing)?.grab._tag, "Puppet")
  assert.deepEqual(grabAt(arena, scene, tall, { lamp: true, puppet: false }, feet, grabbing)?.jump, true)
  assert.equal(grabAt(arena, scene, tall, { lamp: false, puppet: false }, feet, grabbing), null)
})

test("dragging moves the grabbed lamp or puppet and can lock the lamp height", () => {
  const scene = { lamps: [{ x: 0.5, height: 0.5, light: White }], pose: { x: 0.5, depth: 0.5 } }
  const lamp = { _tag: "Lamp", index: 0, dx: 0, dy: 0 } as const
  const moved = dragScene(arena, scene, lamp, { x: stage.width, y: 0 }, false)
  assert.equal(moved.lamps[0]?.x, 1)
  assert.equal(moved.lamps[0]?.height, 1)
  assert.equal(dragScene(arena, scene, lamp, { x: stage.width, y: 0 }, true).lamps[0]?.height, 0.5)
  const puppet = dragScene(arena, scene, { _tag: "Puppet", dx: 0, dy: 0 }, { x: 0, y: stage.height }, false)
  assert.deepEqual(puppet.pose, { x: 0, depth: 1 })
  assert.deepEqual(puppet.lamps, scene.lamps)
})

test("the blocked-lamp mark sits inside the shadow and never above the top margin", () => {
  const lamp = { x: 0.5, height: 0.2 }
  const pose = { x: 0.5, depth: 0.5 }
  const shadow = shadowOf(arena, lamp, pose, tall)
  const mark = blockedMark(arena, lamp, pose, tall, rules.mark)
  const box = boxOf(shadow)
  assert.ok(mark.x >= box.left && mark.x <= box.right)
  assert.ok(mark.y >= rules.mark.top)
})

test("show lamps spread out by count and toggling keeps lamps already placed", () => {
  assert.deepEqual(
    showLamps([White], rules.show).map((lamp) => lamp.x),
    [0.28]
  )
  assert.deepEqual(
    showLamps([Red, Green, Blue], rules.show).map((lamp) => lamp.x),
    [0.12, 0.5, 0.88]
  )
  const red = toggleLight(showLamps([White], rules.show), Red, rules.show)
  assert.deepEqual(
    red.map((lamp) => lamp.light),
    [Red]
  )
  const moved = red.map((lamp) => ({ ...lamp, x: 0.3 }))
  const two = toggleLight(moved, Blue, rules.show)
  assert.deepEqual(
    two.map((lamp) => [lamp.light, lamp.x]),
    [
      [Red, 0.3],
      [Blue, 0.8]
    ]
  )
  assert.deepEqual(
    toggleLight(two, White, rules.show).map((lamp) => lamp.light),
    [White]
  )
  assert.deepEqual(
    toggleLight(red, Red, rules.show).map((lamp) => lamp.light),
    [White]
  )
})
