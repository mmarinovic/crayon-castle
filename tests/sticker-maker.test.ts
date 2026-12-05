import assert from "node:assert/strict"
import { test } from "bun:test"
import { Effect } from "effect"
import { AppConfig } from "../src/config.ts"
import {
  alphaBounds,
  alphaChannel,
  dilateAlpha,
  fitCentered,
  sheetPick,
  squaredDistances,
  stickerSheetLayout
} from "../src/engine/sticker-maker.ts"
import { isMyStickerId, MyStickerStore } from "../src/services/my-sticker-store.ts"
import { StickerId } from "../src/domain/ids.ts"
import { runWithMemoryStore } from "./helpers.ts"

const grid = (width: number, height: number, on: ReadonlyArray<readonly [number, number]>) => {
  const alpha = new Uint8ClampedArray(width * height)
  for (const [x, y] of on) {
    alpha[y * width + x] = 255
  }
  return alpha
}

test("alphaChannel picks every fourth byte", () => {
  assert.deepEqual([...alphaChannel([1, 2, 3, 4, 5, 6, 7, 8])], [4, 8])
})

test("alphaBounds trims to the drawn pixels and ignores faint ones", () => {
  const alpha = grid(10, 8, [
    [2, 3],
    [6, 5]
  ])
  alpha[0] = 5
  assert.deepEqual(alphaBounds(alpha, 10, 8, 10), { x: 2, y: 3, width: 5, height: 3 })
  assert.equal(alphaBounds(new Uint8ClampedArray(80), 10, 8), null)
})

test("fitCentered scales the longer side to fill the padded square", () => {
  assert.deepEqual(fitCentered(100, 50, 200, 20), { x: 20, y: 60, width: 160, height: 80 })
})

test("squaredDistances measures the distance to the nearest drawn pixel", () => {
  const distances = squaredDistances(grid(7, 7, [[3, 3]]), 7, 7)
  assert.equal(distances[3 * 7 + 3], 0)
  assert.equal(distances[3 * 7 + 6], 9)
  assert.equal(distances[0], 18)
})

test("dilateAlpha grows a round outline around the drawing", () => {
  const size = 21
  const grown = dilateAlpha(grid(size, size, [[10, 10]]), size, size, 5)
  assert.equal(grown[10 * size + 14], 255)
  assert.equal(grown[10 * size + 15], 128)
  assert.equal(grown[10 * size + 16], 0)
  assert.equal(grown[(10 + 3) * size + 10 + 3], 255)
  assert.equal(grown[(10 + 4) * size + 10 + 4], 0)
  assert.equal(grown[0], 0)
})

test("stickerSheetLayout fills the page with equal cells inside the margins", () => {
  const cells = stickerSheetLayout({ width: 1000, height: 1400, margin: 50, gap: 20, columns: 4 })
  assert.equal(cells[0]?.width, 210)
  assert.equal(cells.length, 4 * 5)
  for (const cell of cells) {
    assert.ok(cell.x >= 50 && cell.x + cell.width <= 950 + 1e-9)
    assert.ok(cell.y >= 50 && cell.y + cell.height <= 1350 + 1e-9)
  }
  assert.deepEqual(stickerSheetLayout({ width: 50, height: 50, margin: 40, gap: 10, columns: 3 }), [])
})

test("sheetPick repeats the stickers to fill every cell", () => {
  assert.deepEqual(sheetPick(["a", "b"], 5), ["a", "b", "a", "b", "a"])
  assert.deepEqual(sheetPick([], 3), [])
})

const run = <A, E>(effect: Effect.Effect<A, E, MyStickerStore>, capacity?: number) =>
  runWithMemoryStore(effect, MyStickerStore.layer, capacity)

const sticker = (n: number) => ({
  id: StickerId.make(`${AppConfig.stickerMaker.idPrefix}${n}`),
  image: `data:image/png;base64,${"A".repeat(100)}`,
  madeAt: n
})

test("my stickers keep the newest first, cap the count and can be removed", () =>
  run(
    Effect.gen(function* () {
      const store = yield* MyStickerStore
      for (let n = 0; n < AppConfig.stickerMaker.maxStickers; n++) {
        assert.equal((yield* store.add(sticker(n))).droppedOldest, false)
      }
      assert.equal((yield* store.add(sticker(99))).droppedOldest, true)
      const list = yield* store.list
      assert.equal(list.length, AppConfig.stickerMaker.maxStickers)
      assert.equal(list[0]?.id, sticker(99).id)
      yield* store.remove(sticker(99).id)
      assert.equal((yield* store.list)[0]?.id, sticker(AppConfig.stickerMaker.maxStickers - 1).id)
      assert.ok(isMyStickerId(sticker(1).id))
      assert.ok(!isMyStickerId(StickerId.make("star")))
    })
  ))

test("my stickers drop the oldest when storage is full", () =>
  run(
    Effect.gen(function* () {
      const store = yield* MyStickerStore
      yield* store.add(sticker(1))
      yield* store.add(sticker(2))
      const added = yield* store.add(sticker(3))
      assert.equal(added.droppedOldest, true)
      assert.deepEqual(
        (yield* store.list).map((item) => item.madeAt),
        [3, 2]
      )
    }),
    JSON.stringify([sticker(3), sticker(2)]).length + 5
  ))
