import assert from "node:assert/strict"
import { test } from "bun:test"
import { PuppetInks, PuppetTrims } from "../src/constants/puppet-maker.ts"
import { partSvg } from "../src/engine/svg-parts.ts"
import {
  blankPuppet,
  greetingAt,
  greetingOrder,
  isReady,
  nextStep,
  PuppetStepIds,
  puppetParts,
  puppetSvg,
  startPuppet,
  stepDone,
  surprisePuppet
} from "../src/engine/puppet-maker.ts"

test("a puppet is ready to talk once it has eyes and a mouth", () => {
  const puppet = blankPuppet("sock", "green")
  assert.equal(isReady(puppet), false)
  assert.equal(isReady({ ...puppet, eyes: "googly" }), false)
  assert.equal(isReady({ ...puppet, eyes: "googly", mouth: "smile" }), true)
  assert.equal(stepDone(puppet, "body"), true)
  assert.equal(stepDone(puppet, "hat"), false)
  assert.equal(stepDone({ ...puppet, hat: "none" }, "hat"), true)
})

test("the steps go body, eyes, mouth, hair, hat", () => {
  assert.deepEqual(PuppetStepIds, ["body", "eyes", "mouth", "hair", "hat"])
  assert.equal(nextStep("body"), "eyes")
  assert.equal(nextStep("hat"), null)
})

test("a surprise puppet is whole and the same for the same seed", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const puppet = surprisePuppet(seed)
    assert.equal(isReady(puppet), true)
    assert.deepEqual(surprisePuppet(seed), puppet)
    assert.deepEqual(startPuppet(seed).eyes, null)
  }
})

test("greetings take turns, so every greeting is said once before any repeats", () => {
  const count = 5
  assert.deepEqual(
    [...greetingOrder(3, count)].sort((a, b) => a - b),
    [0, 1, 2, 3, 4]
  )
  const first = Array.from({ length: count }, (_, talk) => greetingAt(3, talk, count))
  assert.deepEqual(
    [...first].sort((a, b) => a - b),
    [0, 1, 2, 3, 4]
  )
  assert.ok(greetingAt(3, 12, count) >= 0 && greetingAt(3, 12, count) < count)
})

test("the saved puppet is drawn from the same parts as the one on stage", () => {
  const puppet = {
    kind: "stick",
    color: "purple",
    eyes: "stars",
    mouth: "teeth",
    hair: "spiky",
    hat: "tophat"
  } as const
  const svg = puppetSvg(puppet, 800)
  assert.match(svg, /^<svg [^>]*width="800" height="800"/)
  assert.ok(svg.includes(PuppetTrims.curtain))
  assert.ok(svg.includes(PuppetInks.purple))
  for (const part of puppetParts(puppet, false)) {
    assert.ok(svg.includes(partSvg(part)))
  }
})
