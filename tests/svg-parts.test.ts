import assert from "node:assert/strict"
import { test } from "bun:test"
import { partSvg, svgDocument, svgPart } from "../src/engine/svg-parts.ts"

test("svg parts print as markup with their attributes escaped", () => {
  const part = svgPart("g", { transform: "scale(2)" }, svgPart("path", { d: "M0 0", "data-name": 'a "b" & <c>' }))
  assert.equal(partSvg(part), '<g transform="scale(2)"><path d="M0 0" data-name="a &quot;b&quot; &amp; &lt;c>"/></g>')
  assert.equal(
    svgDocument("0 0 10 10", 50, [svgPart("rect", { width: "10", height: "10" })]),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" width="50" height="50"><rect width="10" height="10"/></svg>'
  )
})
