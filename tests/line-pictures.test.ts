import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { SceneHeight } from "../src/constants/line-pictures.ts"
import { fillPolygon, isSceneDone, lineLevelCount, makeLineScene, startsNear } from "../src/engine/line-pictures.ts"
import { isStrokeDone, traceMove } from "../src/engine/trace-letters.ts"
import { pathLength } from "../src/engine/geometry.ts"

const config = AppConfig.linePictures

test("every level has a scene whose lines stay on the board", () => {
  assert.equal(lineLevelCount, config.ladder.maxLevel)
  for (let level = 1; level <= lineLevelCount; level++) {
    for (let seed = 1; seed <= 20; seed++) {
      const scene = makeLineScene(level, seed)
      assert.ok(scene.length >= 2)
      for (const stroke of scene) {
        assert.ok(stroke.points.length >= 2)
        assert.ok(
          stroke.points.every((point) => point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= SceneHeight)
        )
        assert.ok(fillPolygon(stroke).length === stroke.points.length + 4)
      }
    }
  }
})

test("following each line from its start finishes it, and the scene ends after the last line", () => {
  for (let level = 1; level <= lineLevelCount; level++) {
    const scene = makeLineScene(level, 5)
    scene.forEach((stroke) => {
      const first = stroke.points[0]
      assert.ok(first !== undefined)
      assert.equal(startsNear(stroke, 0, first), true)
      assert.equal(startsNear(stroke, 0, { x: first.x + 0.5, y: first.y }), false)
      let progress = 0
      let last = first
      for (const point of stroke.points) {
        progress = traceMove(stroke.points, progress, last, point, config)
        last = point
      }
      assert.ok(isStrokeDone(stroke.points, progress, config.finishSlack), `level ${level} ${stroke.kind}`)
      assert.ok(pathLength(stroke.points) > 0.2)
    })
    assert.equal(isSceneDone(scene, scene.length), true)
    assert.equal(isSceneDone(scene, scene.length - 1), false)
  }
})
