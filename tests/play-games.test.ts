import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  clampToTable,
  gridSide,
  homeOnTable,
  jigsawLayout,
  makeEdges,
  makePieces,
  scatterPieces,
  snapsHome
} from "../src/engine/jigsaw.ts"
import { dealMemory, flipCard, hideMismatch, isFaceUp, isWon, winners } from "../src/engine/memory.ts"
import type { MemoryGame } from "../src/engine/memory.ts"
import {
  findOpenSpot,
  hitDifference,
  labelRegions,
  matchRegions,
  meanColors,
  nextHint,
  pickRecolor,
  planDifferences,
  rgbDistance
} from "../src/engine/spot-the-difference.ts"
import { hexToRgb } from "../src/engine/color.ts"
import type { DifferenceRules } from "../src/engine/spot-the-difference.ts"
import { seededRandom } from "../src/engine/random.ts"

const pointsOf = (path: string) =>
  [...path.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((match) => `${match[1]} ${match[2]}`)

const xs = (path: string) => [...path.matchAll(/(-?\d+(?:\.\d+)?) -?\d/g)].map((match) => Number(match[1]))

test("jigsaw grids are square", () => {
  assert.deepEqual([4, 9, 16, 25].map(gridSide), [2, 3, 4, 5])
})

test("neighbouring jigsaw pieces share one edge: a tab on one side, a blank on the other", () => {
  const edges = makeEdges(3, 3, seededRandom(5))
  assert.equal(edges.horizontal.length, 2)
  assert.equal(edges.vertical.length, 3)
  assert.equal(edges.vertical[0]?.length, 2)
  const pieces = makePieces(edges, 100)
  assert.equal(pieces.length, 9)
  const corner = pieces[0]
  assert.ok(corner)
  assert.match(corner.path, /^M0 0 L100 0 /)
  assert.match(corner.path, /L0 0 Z$/)
  const centre = pieces[4]
  assert.ok(centre)
  assert.equal((centre.path.match(/C/g) ?? []).length, 16)
  const shared = pointsOf(pieces[0]!.path).filter((point) => pointsOf(pieces[1]!.path).includes(point))
  assert.ok(shared.length >= 9)
})

test("tabs reach outside the cell and blanks reach inside", () => {
  const edges = makeEdges(2, 1, seededRandom(3))
  const [left, right] = makePieces(edges, 100)
  const out = edges.vertical[0]?.[0]?.out
  if (out === 1) {
    assert.ok(Math.max(...xs(left!.path)) > 120)
    assert.ok(Math.min(...xs(right!.path).filter((x) => x > 0)) >= 100)
  } else {
    assert.ok(Math.min(...xs(right!.path)) < 80)
  }
})

test("scattered pieces stay on the table and away from their home", () => {
  for (const count of [4, 9, 16, 25]) {
    for (const wide of [1.5, 0.55]) {
      const layout = jigsawLayout(count, 600, wide, 0.3, 0.07)
      const side = gridSide(count)
      const pieces = makePieces(makeEdges(side, side, seededRandom(count)), layout.cell)
      const spots = scatterPieces(pieces, layout, seededRandom(count + 1), layout.cell * 0.6)
      assert.equal(spots.length, count)
      spots.forEach((spot, index) => {
        assert.ok(spot.x >= 0 && spot.y >= 0)
        assert.ok(spot.x <= layout.width - layout.cell + 0.001 && spot.y <= layout.height - layout.cell + 0.001)
        if (count > 4) {
          assert.ok(!snapsHome(spot, homeOnTable(pieces[index]!, layout), layout.cell * 0.32))
        }
      })
    }
  }
})

test("a piece snaps only when it is close to home", () => {
  assert.ok(snapsHome({ x: 105, y: 95 }, { x: 100, y: 100 }, 20))
  assert.ok(!snapsHome({ x: 140, y: 100 }, { x: 100, y: 100 }, 20))
  const layout = jigsawLayout(9, 600, 1.5, 0.3, 0.07)
  assert.deepEqual(clampToTable({ x: -50, y: 9999 }, layout), { x: 0, y: layout.height - layout.cell })
})

const play = (game: MemoryGame, index: number) => flipCard(game, index)

test("memory deals pairs", () => {
  const game = dealMemory(["a", "b", "c", "d", "e", "f", "g", "h", "i"], 12, 1, seededRandom(2))
  assert.equal(game.faces.length, 12)
  const counts = new Map<string, number>()
  game.faces.forEach((face) => counts.set(face, (counts.get(face) ?? 0) + 1))
  assert.equal(counts.size, 6)
  assert.ok([...counts.values()].every((count) => count === 2))
})

test("memory: a match stays up, a mismatch waits and flips back", () => {
  const game: MemoryGame = { ...dealMemory(["a", "b"], 4, 1, seededRandom(1)), faces: ["a", "b", "a", "b"] }
  const first = play(game, 0)
  assert.equal(first.outcome, "first")
  assert.equal(play(first.game, 0).outcome, "ignored")
  const miss = play(first.game, 1)
  assert.equal(miss.outcome, "mismatch")
  assert.equal(play(miss.game, 2).outcome, "ignored")
  assert.equal(miss.game.moves, 1)
  const hidden = hideMismatch(miss.game)
  assert.ok(!isFaceUp(hidden, 0) && !isFaceUp(hidden, 1))
  const match = play(play(hidden, 0).game, 2)
  assert.equal(match.outcome, "match")
  assert.ok(isFaceUp(match.game, 0) && isFaceUp(match.game, 2))
  assert.equal(play(match.game, 0).outcome, "ignored")
  const won = play(play(match.game, 1).game, 3)
  assert.equal(won.outcome, "won")
  assert.ok(isWon(won.game))
  assert.equal(won.game.moves, 3)
})

test("memory: two players take turns after a miss and keep the turn after a match", () => {
  const game: MemoryGame = { ...dealMemory(["a", "b"], 4, 2, seededRandom(1)), faces: ["a", "b", "a", "b"] }
  const miss = hideMismatch(play(play(game, 0).game, 1).game)
  assert.equal(miss.turn, 1)
  const match = play(play(miss, 0).game, 2).game
  assert.equal(match.turn, 1)
  assert.deepEqual(match.scores, [0, 1])
  const end = play(play(match, 1).game, 3).game
  assert.deepEqual(end.scores, [0, 2])
  assert.deepEqual(winners(end), [1])
})

const stripes = (size: number, cell = 50): Uint8Array => {
  const wall = new Uint8Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (x % cell === 0 || y % cell === 0) {
        wall[y * size + x] = 1
      }
    }
  }
  return wall
}

const rules: DifferenceRules = {
  count: 5,
  minArea: 400,
  maxArea: 5000,
  minSide: 20,
  minGap: 70,
  darkLimit: 60,
  minColorDistance: 150,
  spotPadding: 6,
  minRadius: 22,
  stickerSize: 30,
  stickerCount: 4
}

test("regions are found between the lines", () => {
  const map = labelRegions(stripes(200), 200)
  assert.equal(map.regions.length, 16)
  const region = map.regions[0]
  assert.ok(region)
  assert.equal(region.area, 49 * 49)
  assert.equal(map.labels[0], 0)
  const pixels = new Uint8ClampedArray(200 * 200 * 4).fill(200)
  const colors = meanColors(map, pixels)
  assert.deepEqual(colors[0], { r: 200, g: 200, b: 200 })
})

test("regions found at a larger size match the regions they came from", () => {
  const small = labelRegions(stripes(200), 200)
  const large = labelRegions(stripes(800, 200), 800)
  const matched = matchRegions(small, large, [1, 6])
  assert.equal(matched.size, 2)
  for (const [target, id] of matched) {
    const region = large.regions[target - 1]
    const source = small.regions[id - 1]
    assert.ok(region && source)
    assert.ok(Math.abs(region.cx / 4 - source.cx) < 2 && Math.abs(region.cy / 4 - source.cy) < 2)
  }
})

test("differences are spread out, visible and found by tapping", () => {
  const map = labelRegions(stripes(400), 400)
  const pixels = new Uint8ClampedArray(400 * 400 * 4).fill(240)
  const colors = meanColors(map, pixels)
  const palette = ["#E53935", "#1E88E5", "#43A047", "#FFF176"]
  for (let seed = 0; seed < 20; seed++) {
    const plan = planDifferences(map, colors, palette, rules, seededRandom(seed))
    assert.equal(plan.spots.length, 5)
    plan.recolors.forEach((recolor) =>
      assert.ok(rgbDistance(hexToRgb(recolor.color), { r: 240, g: 240, b: 240 }) >= rules.minColorDistance)
    )
    const ids = new Set(plan.recolors.map((recolor) => recolor.region))
    assert.equal(ids.size, plan.recolors.length)
    plan.spots.forEach((spot, index) => {
      assert.equal(hitDifference(plan.spots, [], spot.x, spot.y, 0), index)
      plan.spots.forEach((other, otherIndex) => {
        if (otherIndex !== index) {
          assert.ok(Math.hypot(spot.x - other.x, spot.y - other.y) > 20)
        }
      })
    })
  }
})

test("a tap far from every difference, or on a found one, finds nothing", () => {
  const spots = [
    { kind: "recolor" as const, x: 100, y: 100, radius: 30 },
    { kind: "sticker" as const, x: 300, y: 300, radius: 30 }
  ]
  assert.equal(hitDifference(spots, [], 200, 200, 10), -1)
  assert.equal(hitDifference(spots, [0], 100, 100, 10), -1)
  assert.equal(hitDifference(spots, [], 135, 100, 10), 0)
  assert.equal(nextHint(spots, [0]), 1)
  assert.equal(nextHint(spots, [0, 1]), -1)
})

test("recolors pick a far color, and stickers go where there is room", () => {
  assert.equal(pickRecolor({ r: 250, g: 250, b: 250 }, ["#FFFFFF", "#1E88E5"], seededRandom(1), 150), "#1E88E5")
  const map = labelRegions(new Uint8Array(100 * 100), 100)
  const spot = findOpenSpot(map, 30, [], 10, seededRandom(1))
  assert.ok(spot)
  assert.equal(findOpenSpot(labelRegions(stripes(100), 100), 60, [], 10, seededRandom(1)), null)
})
