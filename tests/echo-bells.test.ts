import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { bellLevel, makeTune, tapFits, tuneDone } from "../src/engine/echo-bells.ts"

const levels = AppConfig.echoBells.levels.length

test("tunes grow with the level and only use the bells on the table", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 30; seed++) {
      const tune = makeTune(level, seed)
      assert.equal(tune.notes.length, bellLevel(level).length)
      assert.equal(tune.bells, bellLevel(level).bells)
      assert.ok(tune.notes.every((note) => note >= 0 && note < tune.bells))
    }
  }
  assert.ok(bellLevel(levels).length > bellLevel(1).length)
})

test("a tune starts with two different bells and never rings one bell three times in a row", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const tune = makeTune(9, seed)
    assert.notEqual(tune.notes[0], tune.notes[1])
    tune.notes.forEach((note, index) => {
      if (index >= 2) {
        assert.ok(!(note === tune.notes[index - 1] && note === tune.notes[index - 2]), `seed ${seed}`)
      }
    })
  }
})

test("the same level and seed always make the same tune", () => {
  assert.deepEqual(makeTune(4, 42), makeTune(4, 42))
})

test("a tap fits only the bell that comes next, and the tune ends after its last note", () => {
  const tune = makeTune(3, 5)
  const first = tune.notes[0]
  assert.ok(first !== undefined)
  assert.equal(tapFits(tune, 0, first), true)
  assert.equal(tapFits(tune, 0, (first + 1) % tune.bells), false)
  assert.equal(tuneDone(tune, tune.notes.length - 1), false)
  assert.equal(tuneDone(tune, tune.notes.length), true)
})
