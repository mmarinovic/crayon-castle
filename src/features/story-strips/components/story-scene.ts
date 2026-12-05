import type { Html } from "@effect/ui/html"
import { StoryInk } from "../../../constants/story-strips.ts"
import { shapeAttrs } from "../../../engine/story-strips.ts"
import type { SceneShape } from "../../../engine/story-strips.ts"

export const StoryScene = <M>(h: Html.H<M>, shapes: ReadonlyArray<SceneShape>, className = "size-full") =>
  h.svg
    .class("block", className)
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true", preserveAspectRatio: "xMidYMid slice" })
    .children(
      shapes.map((shape, index) => {
        const attrs = shapeAttrs(shape, StoryInk)
        const key = String(index)
        switch (shape.kind) {
          case "circle":
            return h.circle.key(key).attrs(attrs)
          case "ellipse":
            return h.ellipse.key(key).attrs(attrs)
          case "rect":
            return h.rect.key(key).attrs(attrs)
          default:
            return h.path.key(key).attrs(attrs)
        }
      })
    )
