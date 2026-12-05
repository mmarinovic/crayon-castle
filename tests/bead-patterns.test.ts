import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { beadLevel, fitsNext, isStrung, makeBeadRound, nextBlank, shownBead } from "../src/engine/bead-patterns.ts"

const levels = AppConfig.beadPatterns.levels.length

test("every bead row repeats its pattern and leaves the first round of it showing", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 20; seed++) {
      const round = makeBeadRound(level, seed)
      const unit = beadLevel(level).unit.length
      round.beads.forEach((bead, index) => {
        if (index >= unit) {
          assert.equal(bead, round.beads[index - unit])
        }
      })
      assert.equal(round.blanks.length, beadLevel(level).blanks)
      assert.ok(round.blanks.every((blank) => blank >= unit && blank < round.beads.length))
      assert.equal(new Set(round.blanks).size, round.blanks.length)
    }
  }
})

test("the bead pots hold every color the pattern needs, plus spares at higher levels", () => {
  for (let level = 1; level <= levels; level++) {
    const round = makeBeadRound(level, 7)
    for (const blank of round.blanks) {
      const bead = round.beads[blank]
      assert.ok(bead !== undefined && round.choices.includes(bead))
    }
    assert.equal(round.choices.length, new Set(beadLevel(level).unit).size + beadLevel(level).spare)
  }
})

test("beads go on in order, and only the right color fits the next gap", () => {
  const round = makeBeadRound(5, 3)
  const first = nextBlank(round, 0)
  assert.ok(first !== null)
  const right = round.beads[first]
  assert.ok(right !== undefined)
  const wrong = round.choices.find((color) => color !== right)
  assert.ok(wrong !== undefined)
  assert.equal(fitsNext(round, 0, right), true)
  assert.equal(fitsNext(round, 0, wrong), false)
  assert.equal(shownBead(round, 0, first), null)
  assert.equal(shownBead(round, 1, first), right)
  assert.equal(isStrung(round, round.blanks.length - 1), false)
  assert.equal(isStrung(round, round.blanks.length), true)
})

test("middle gaps appear only on the levels that ask for them", () => {
  for (let level = 1; level <= levels; level++) {
    const spec = beadLevel(level)
    const round = makeBeadRound(level, 11)
    const ends = round.blanks.every((blank) => blank >= round.beads.length - spec.blanks)
    assert.equal(ends, !spec.middle, `level ${level}`)
  }
})
