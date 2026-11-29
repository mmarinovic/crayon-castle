import assert from "node:assert/strict"
import { test } from "bun:test"
import { colorize } from "../scripts/lib/colorize.ts"

const palette = ["#111111", "#222222"]

test("closed shapes get palette colors, lines and black details keep theirs", () => {
  const svg = `<circle r="9"/><path d="M0 0" fill="none"/><circle r="2" fill="#000"/><rect width="4"/>`
  const result = colorize(svg, palette, "a")
  assert.equal((result.match(/fill="#(111111|222222)"/g) ?? []).length, 2)
  assert.ok(result.includes(`fill="none"`))
  assert.ok(result.includes(`fill="#000"`))
})

test("clip paths stay untouched and white letter fills are colored", () => {
  const svg = `<clipPath id="c"><rect width="4"/></clipPath><use href="#l" fill="#fff"/>`
  const result = colorize(svg, palette, "a")
  assert.ok(result.includes(`<clipPath id="c"><rect width="4"/></clipPath>`))
  assert.ok(!result.includes(`fill="#fff"`))
})
