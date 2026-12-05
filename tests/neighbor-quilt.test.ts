import assert from "node:assert/strict"
import { test } from "bun:test"
import { QuiltLevels, QuiltSpools } from "../src/constants/neighbor-quilt.ts"
import {
  brokenLinks,
  clashes,
  fewestColors,
  generateQuilt,
  isSewn,
  neighborsOf,
  patchCenter,
  quiltHint,
  seamsOf,
  solveQuilt,
  startColors
} from "../src/engine/neighbor-quilt.ts"
import type { Quilt } from "../src/engine/neighbor-quilt.ts"
import { seededRandom } from "../src/engine/random.ts"

const Seeds = 60

const quiltsOf = (level: number): Array<Quilt> =>
  Array.from({ length: Seeds }, (_, seed) => generateQuilt(QuiltLevels[level]!, seededRandom(seed * 104_729 + level)))

const connected = (quilt: Quilt, patch: number): boolean => {
  const mine = quilt.cells.flatMap((owner, cell) => (owner === patch ? [cell] : []))
  const seen = new Set([mine[0]])
  const queue = [mine[0] ?? 0]
  while (queue.length > 0) {
    const cell = queue.pop() ?? 0
    const column = cell % quilt.columns
    for (const next of [
      column > 0 ? cell - 1 : -1,
      column < quilt.columns - 1 ? cell + 1 : -1,
      cell - quilt.columns,
      cell + quilt.columns
    ]) {
      if (next >= 0 && quilt.cells[next] === patch && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return seen.size === mine.length
}

test("a wheel of five around a hub needs four colors", () => {
  const wheel = [
    [1, 2, 3, 4, 5],
    [0, 2, 5],
    [0, 1, 3],
    [0, 2, 4],
    [0, 3, 5],
    [0, 4, 1]
  ]
  assert.equal(fewestColors(wheel), 4)
  assert.equal(solveQuilt(wheel, 3, [], []), null)
  const colors = solveQuilt(wheel, 4, [], [])
  assert.ok(colors !== null)
  wheel.forEach((list, patch) => list.forEach((other) => assert.notEqual(colors[patch], colors[other])))
})

test("linked patches share a color and touching links are impossible", () => {
  const path = [[1], [0, 2], [1]]
  const colors = solveQuilt(path, 2, [], [[0, 2]])
  assert.ok(colors !== null)
  assert.equal(colors[0], colors[2])
  assert.equal(solveQuilt(path, 3, [], [[0, 1]]), null)
  assert.equal(solveQuilt(path, 2, [0, null, 1], [[0, 2]]), null)
})

test("every generated quilt on every level can be sewn with the offered spools", () => {
  QuiltLevels.forEach((spec, level) => {
    for (const quilt of quiltsOf(level)) {
      assert.equal(quilt.cells.length, spec.columns * spec.rows)
      assert.ok(quilt.cells.every((patch) => patch >= 0 && patch < spec.patches))
      assert.ok(quilt.spools <= QuiltSpools.length)
      for (let patch = 0; patch < quilt.patches; patch++) {
        assert.ok(connected(quilt, patch), `level ${level + 1} patch ${patch} is one piece`)
      }
      assert.deepEqual(quilt.neighbors, neighborsOf(quilt.cells, quilt.columns, quilt.rows, quilt.patches))
      const solution = solveQuilt(quilt.neighbors, quilt.spools, quilt.given, quilt.links)
      assert.ok(solution !== null, `level ${level + 1} is solvable`)
      assert.ok(isSewn(quilt, solution))
      assert.equal(quilt.given.filter((color) => color !== null).length, spec.givens)
      assert.equal(quilt.links.length, spec.links)
      for (const [a, b] of quilt.links) {
        assert.ok(!quilt.neighbors[a]?.includes(b))
      }
    }
  })
})

test("the hardest quilts usually need all four spools", () => {
  for (const level of [7, 8]) {
    const needFour = quiltsOf(level).filter((quilt) => fewestColors(quilt.neighbors) === 4).length
    assert.ok(needFour >= Seeds * 0.8, `level ${level + 1}: ${needFour}`)
  }
})

test("three-spool quilts never need a fourth color", () => {
  QuiltLevels.forEach((spec, level) => {
    if (spec.spools === 3) {
      for (const quilt of quiltsOf(level).filter((item) => item.spools === 3)) {
        assert.ok(fewestColors(quilt.neighbors) <= 3)
      }
    }
  })
})

test("clashes and broken links are found and the hint leads to a sewn quilt", () => {
  for (const level of [0, 4, 8]) {
    for (const quilt of quiltsOf(level).slice(0, 10)) {
      let colors = startColors(quilt)
      const [a, b] = [0, quilt.neighbors[0]?.[0] ?? 1]
      colors[a] = quilt.given[a] ?? 0
      colors[b] = quilt.given[b] ?? colors[a]
      if (colors[a] === colors[b]) {
        assert.ok(clashes(quilt, colors).length > 0)
      }
      for (let step = 0; step < quilt.patches * 3 && !isSewn(quilt, colors); step++) {
        const hint = quiltHint(quilt, colors)
        assert.ok(hint !== null)
        assert.equal(quilt.given[hint.patch], null)
        colors = colors.map((color, patch) => (patch === hint.patch ? hint.color : color))
      }
      assert.ok(isSewn(quilt, colors), `level ${level + 1} finishes by following hints`)
      assert.deepEqual(brokenLinks(quilt, colors), [])
    }
  }
})

test("seams run between different patches and centers sit inside their patch", () => {
  const quilt = quiltsOf(5)[0]!
  const seams = seamsOf(quilt)
  const pairs = new Set(seams.map((seam) => `${seam.a}-${seam.b}`))
  quilt.neighbors.forEach((list, a) => list.forEach((b) => assert.ok(pairs.has(a < b ? `${a}-${b}` : `${b}-${a}`))))
  for (let patch = 0; patch < quilt.patches; patch++) {
    const [x, y] = patchCenter(quilt, patch)
    assert.equal(quilt.cells[Math.floor(y) * quilt.columns + Math.floor(x)], patch)
  }
})
