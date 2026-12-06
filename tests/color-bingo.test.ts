import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { TwinOf, TwinShadeIds } from "../src/constants/named-shades.ts"
import type { TwinShade } from "../src/constants/named-shades.ts"
import { bingoLevel, calledCell, calledColor, cellFits, makeBingoCard, winningLine } from "../src/engine/color-bingo.ts"

const levels = AppConfig.colorBingo.levels.length

const isTwin = (color: string): color is TwinShade => TwinShadeIds.some((twin) => twin === color)

test("a card holds every color once and puts each light or dark shade next to its plain twin", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const card = makeBingoCard(level, seed)
      const spec = bingoLevel(level)
      assert.equal(card.cells.length, spec.size * spec.size)
      assert.equal(new Set(card.cells).size, card.cells.length)
      const twins = card.cells.filter(isTwin)
      assert.ok(twins.length >= Math.min(spec.twins, card.cells.length), `level ${level} seed ${seed}`)
      for (const twin of twins) {
        assert.ok(card.cells.includes(TwinOf[twin]), `${twin} without ${TwinOf[twin]}`)
      }
    }
  }
})

test("following every call fills a line before the card runs out", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const card = makeBingoCard(level, seed)
      const marked: Array<number> = []
      while (winningLine(card, marked) === null) {
        const cell = calledCell(card, marked, seed)
        assert.ok(!marked.includes(cell))
        assert.equal(card.cells[cell], calledColor(card, marked, seed))
        assert.ok(cellFits(card, marked, seed, cell))
        marked.push(cell)
        assert.ok(marked.length <= card.cells.length)
      }
      assert.equal(winningLine(card, marked)?.length, card.size)
    }
  }
})

test("only the called color fits, and a card repeats for its seed", () => {
  const card = makeBingoCard(3, 12)
  const called = calledCell(card, [], 12)
  const other = (called + 1) % card.cells.length
  assert.equal(cellFits(card, [], 12, other), false)
  assert.equal(cellFits(card, [called], 12, called), false)
  assert.deepEqual(makeBingoCard(3, 12), card)
})
