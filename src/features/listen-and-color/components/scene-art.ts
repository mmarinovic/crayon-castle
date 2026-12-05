import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { PaperWhite } from "../../../constants/basic-colors.ts"
import { ScenePaths, SceneTrims } from "../../../constants/listen-and-color.ts"
import type { ScenePart } from "../../../constants/listen-and-color.ts"

const DrawOrder: ReadonlyArray<ScenePart> = ["cloud", "sun", "tree", "roof", "wall", "door", "window", "flower"]

export interface SceneArtOptions<M> {
  readonly paint: (part: ScenePart) => string | null
  readonly glow: ScenePart | null
  readonly missed: ScenePart | null
  readonly oops: number
  readonly tap: ((part: ScenePart) => M) | null
  readonly label: (part: ScenePart) => string
}

const outline = { stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round" } as const

export const SceneArt = <M>(h: Html.H<M>, options: SceneArtOptions<M>) =>
  h.svg
    .class("size-full overflow-visible")
    .attr("viewBox", "0 0 300 220")
    .attr("aria-hidden", options.tap === null ? "true" : undefined)
    .children(
      h.rect.attrs({ x: "0", y: "0", width: "300", height: "220", rx: "18", fill: SceneTrims.sky }),
      h.path.attrs({ d: "M0 200h300v8a12 12 0 0 1-12 12H12A12 12 0 0 1 0 208z", fill: SceneTrims.ground }),
      h.path.attrs({ d: "M241 132h14v70h-14z", fill: SceneTrims.trunk, ...outline }),
      h.path.attrs({
        d: "M214 186v18 M214 196c6-6 12-6 14-4",
        fill: "none",
        stroke: SceneTrims.stem,
        "stroke-width": "4",
        "stroke-linecap": "round"
      }),
      DrawOrder.map((part) => {
        const fill = options.paint(part) ?? PaperWhite
        const shape = h.path
          .class("transition-[fill] duration-300 motion-reduce:transition-none")
          .attrs({ d: ScenePaths[part], fill, ...outline })
        const glow =
          options.glow === part &&
          h.path.class("motion-safe:animate-pulse pointer-events-none").attrs({
            d: ScenePaths[part],
            fill: "none",
            stroke: Ink,
            "stroke-width": "3",
            "stroke-dasharray": "7 6",
            opacity: "0.9"
          })
        const group = h.g
          .key(`${part}-${options.missed === part ? options.oops : 0}`)
          .class(
            "[transform-box:fill-box] origin-center",
            options.tap !== null && "cursor-pointer",
            options.missed === part && "motion-safe:animate-swirl"
          )
        const live =
          options.tap === null
            ? group
            : group.attrs({ role: "button", "aria-label": options.label(part) }).on("click", options.tap(part))
        return live.children(
          shape,
          part === "door" && h.circle.attrs({ cx: "128", cy: "178", r: "3", fill: SceneTrims.knob }),
          part === "window" &&
            h.path.attrs({ d: "M82 126v28 M66 140h32", stroke: Ink, "stroke-width": "3", "pointer-events": "none" }),
          part === "flower" && h.circle.attrs({ cx: "214", cy: "182", r: "6", fill: SceneTrims.center, ...outline }),
          glow
        )
      })
    )
