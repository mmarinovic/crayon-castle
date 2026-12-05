import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { RainbowOrder } from "../src/constants/rainbow-maker.ts"
import {
  archColor,
  fitsNext,
  isPainted,
  isRainbowDone,
  makeRainbow,
  nextArch,
  rainbowLevel
} from "../src/engine/rainbow-maker.ts"

const levels = AppConfig.rainbowMaker.levels.length

test("every rainbow leaves the right arches open and offers each missing color", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 30; seed++) {
      const rainbow = makeRainbow(level, seed)
      const spec = rainbowLevel(level)
      assert.equal(rainbow.given.length, spec.given)
      assert.equal(rainbow.given.length + rainbow.open.length, RainbowOrder.length)
      assert.equal(rainbow.crayons.length, rainbow.open.length + spec.extra)
      for (const arch of rainbow.open) {
        assert.ok(rainbow.crayons.includes(archColor(arch)))
      }
    }
  }
})

test("arches are painted from the outside in, in rainbow order", () => {
  const rainbow = makeRainbow(levels, 3)
  let done = 0
  while (!isRainbowDone(rainbow, done)) {
    const arch = nextArch(rainbow, done)
    assert.ok(arch !== null)
    assert.equal(isPainted(rainbow, done, arch), false)
    assert.equal(fitsNext(rainbow, done, archColor(arch)), true)
    assert.equal(fitsNext(rainbow, done, "brown"), false)
    done += 1
    assert.equal(isPainted(rainbow, done, arch), true)
  }
  assert.equal(nextArch(rainbow, done), null)
  assert.deepEqual(makeRainbow(4, 8), makeRainbow(4, 8))
})
