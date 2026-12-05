import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  acceptedTunnels,
  dealTrain,
  forgiven,
  isAccepted,
  nextPace,
  ruleSchedule,
  signChanges,
  trackHelp,
  trainStars,
  varyingRules
} from "../src/engine/switch-track.ts"
import type { TrackLevel } from "../src/engine/switch-track.ts"
import { seededRandom } from "../src/engine/random.ts"

const config = AppConfig.switchTrack
const levels: ReadonlyArray<TrackLevel> = config.levels
const level = (number: number): TrackLevel => {
  const found = levels[number - 1]
  assert.ok(found)
  return found
}

test("every car has a tunnel to go to, on every level", () => {
  for (const [index, spec] of levels.entries()) {
    for (let seed = 1; seed < 40; seed++) {
      const train = dealTrain(spec, seededRandom(seed), config.deal)
      assert.equal(train.tunnels.length, spec.tunnels, `level ${index + 1}`)
      assert.equal(train.cars.length, spec.cars, `level ${index + 1}`)
      for (const car of train.cars) {
        const accepted = acceptedTunnels(train.tunnels, car)
        assert.ok(accepted.length >= 1, `level ${index + 1} seed ${seed}`)
        if (car.ban === null) {
          assert.equal(accepted.length, 1)
        }
      }
    }
  }
})

test("tunnels differ on every rule the level sorts by", () => {
  for (const spec of levels) {
    const train = dealTrain(spec, seededRandom(7), config.deal)
    for (const rule of varyingRules(spec)) {
      const values = new Set(train.tunnels.map((tunnel) => tunnel[rule]))
      assert.equal(values.size, spec.tunnels)
    }
  }
})

test("the youngest level sorts plain colors with nothing to distract", () => {
  const train = dealTrain(level(1), seededRandom(3), config.deal)
  assert.equal(new Set(train.cars.map((car) => car.shape)).size, 1)
  assert.equal(new Set(train.cars.map((car) => car.pattern)).size, 1)
  assert.ok(train.cars.every((car) => car.rule === "color" && car.ban === null))
})

test("the card-sort level sorts by color first, then by shape", () => {
  const rules = ruleSchedule(level(3), seededRandom(1), config.deal)
  assert.deepEqual(rules, ["color", "color", "color", "color", "shape", "shape", "shape", "shape"])
  const train = dealTrain(level(3), seededRandom(9), config.deal)
  assert.ok(signChanges(train.cars, 4))
  assert.ok(!signChanges(train.cars, 3))
})

test("most cars pull the two rules apart, so the sign matters", () => {
  let conflicts = 0
  let total = 0
  for (let seed = 1; seed < 30; seed++) {
    const train = dealTrain(level(5), seededRandom(seed), config.deal)
    for (const car of train.cars) {
      const byColor = train.tunnels.findIndex((tunnel) => tunnel.color === car.color)
      const byShape = train.tunnels.findIndex((tunnel) => tunnel.shape === car.shape)
      total++
      conflicts += byColor === byShape ? 0 : 1
    }
  }
  assert.ok(conflicts / total > 0.6)
})

test("mixed levels switch the sign but never run too long on one rule", () => {
  for (let seed = 1; seed < 30; seed++) {
    const rules = ruleSchedule(level(6), seededRandom(seed), config.deal)
    let run = 1
    let switches = 0
    for (let index = 1; index < rules.length; index++) {
      if (rules[index] === rules[index - 1]) {
        run++
      } else {
        run = 1
        switches++
      }
      assert.ok(run <= config.deal.maxRun)
    }
    assert.ok(switches >= 2)
  }
})

test("a crossed tunnel takes no car, and its color may go anywhere else", () => {
  const tunnels = [
    { color: 0, shape: 0, pattern: 0 },
    { color: 1, shape: 1, pattern: 1 },
    { color: 2, shape: 2, pattern: 2 }
  ]
  const car = { color: 1, shape: 2, pattern: 0, rule: "color" as const, ban: 1 }
  assert.deepEqual(acceptedTunnels(tunnels, car), [0, 2])
  assert.ok(!isAccepted(tunnels, car, 1))
  const plain = { ...car, ban: null }
  assert.deepEqual(acceptedTunnels(tunnels, plain), [1])
  assert.deepEqual(acceptedTunnels(tunnels, { ...plain, rule: "shape" }), [2])
  assert.deepEqual(acceptedTunnels(tunnels, { ...plain, rule: "pattern" }), [0])
})

test("the oldest level brings crossed tunnels", () => {
  let bans = 0
  for (let seed = 1; seed < 20; seed++) {
    bans += dealTrain(level(8), seededRandom(seed), config.deal).cars.filter((car) => car.ban !== null).length
  }
  assert.ok(bans > 0)
})

test("the pace speeds up for quick sorters and slows for careful ones", () => {
  assert.ok(nextPace(1, 9, 10, config.pace) < 1)
  assert.ok(nextPace(1, 1, 10, config.pace) > 1)
  assert.equal(nextPace(1, 5, 10, config.pace), 1)
  assert.equal(nextPace(config.pace.min, 10, 10, config.pace), config.pace.min)
  assert.equal(nextPace(config.pace.max, 0, 10, config.pace), config.pace.max)
})

test("one bump per train is forgiven", () => {
  assert.equal(forgiven(1, config.slack), 0)
  assert.equal(forgiven(2, config.slack), 2)
})

test("the level ladder climbs exactly as many levels as there are", () => {
  assert.equal(AppConfig.switchTrack.ladder.maxLevel, AppConfig.switchTrack.levels.length)
})

test("a train earns three stars for at most one slip, two for a few, one otherwise", () => {
  const limits = config.starMistakes
  assert.deepEqual(
    [0, 1, 2, 3, 4, 9].map((mistakes) => trainStars(mistakes, limits)),
    [3, 3, 2, 2, 1, 1]
  )
})

test("help glows the right tunnels after a slip or hint, and toddlers see a hand on the first car", () => {
  const calm = { active: true, toddler: false, car: 2, carMistakes: 0, hinted: false, slow: false }
  assert.deepEqual(trackHelp([1, 2], calm), { glow: [], hand: null })
  assert.deepEqual(trackHelp([1, 2], { ...calm, carMistakes: 1 }), { glow: [1, 2], hand: null })
  assert.deepEqual(trackHelp([1, 2], { ...calm, hinted: true }), { glow: [1, 2], hand: 1 })
  assert.deepEqual(trackHelp([0], { ...calm, toddler: true, car: 0 }), { glow: [0], hand: 0 })
  assert.deepEqual(trackHelp([0], { ...calm, toddler: true, slow: true }), { glow: [0], hand: 0 })
  assert.deepEqual(trackHelp([0], { ...calm, toddler: true }), { glow: [], hand: null })
  assert.deepEqual(trackHelp([0], { ...calm, active: false, hinted: true }), { glow: [], hand: null })
})
