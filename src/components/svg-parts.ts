import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import type { SvgPart } from "../engine/svg-parts.ts"

const builder = <M>(h: Html.H<M>, part: SvgPart) => {
  switch (part.tag) {
    case "g":
      return h.g.attrs(part.attrs)
    case "defs":
      return h.defs.attrs(part.attrs)
    case "pattern":
      return h.pattern.attrs(part.attrs)
    case "linearGradient":
      return h.linearGradient.attrs(part.attrs)
    case "stop":
      return h.stop.attrs(part.attrs)
    case "path":
      return h.path.attrs(part.attrs)
    case "circle":
      return h.circle.attrs(part.attrs)
    case "ellipse":
      return h.ellipse.attrs(part.attrs)
    case "rect":
      return h.rect.attrs(part.attrs)
    case "polygon":
      return h.polygon.attrs(part.attrs)
  }
}

export const SvgParts = <M>(h: Html.H<M>, parts: ReadonlyArray<SvgPart>, prefix = "part"): View.Children<M, never> =>
  parts.map((part, index) => {
    const key = `${prefix}-${index}`
    const node = builder(h, part).key(key)
    return part.children.length === 0 ? node : node.children(SvgParts(h, part.children, key))
  })
