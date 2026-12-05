import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { HuntDecor, HuntPaints } from "../../../constants/color-hunt.ts"
import type { HuntColor, HuntSceneId, HuntShape } from "../../../constants/color-hunt.ts"
import { HuntBackdrop } from "./hunt-backdrop.ts"
import { ShapeArt } from "../../../components/game-kit/hunt-shapes.ts"

export interface PlacedThing {
  readonly kind: HuntShape
  readonly x: number
  readonly y: number
  readonly size: number
  readonly tilt: number
}

export interface HuntBoardOptions<M> {
  readonly scene: HuntSceneId
  readonly wide: boolean
  readonly things: ReadonlyArray<PlacedThing>
  readonly colors: ReadonlyArray<HuntColor>
  readonly found: ReadonlyArray<number>
  readonly cheering: ReadonlyArray<number>
  readonly hint: number | null
  readonly wrong: number | null
  readonly wiggles: number
  readonly label: string
  readonly thingLabel: (index: number) => string
  readonly onTap: ((index: number) => M) | null
}

const starPath = "M0 -24 L7 -9 L23 -7 L11 4 L14 20 L0 12 L-14 20 L-11 4 L-23 -7 L-7 -9 Z"

const FoundStar = <M>(h: Html.H<M>, size: number) =>
  h.g.attr("transform", `translate(${(size * 0.34).toFixed(1)} ${(-size * 0.34).toFixed(1)})`).children(
    h.path.class("[transform-box:fill-box] origin-center motion-safe:animate-swirl").attrs({
      d: starPath,
      fill: HuntDecor.star,
      stroke: HuntDecor.ink,
      "stroke-width": "4",
      "stroke-linejoin": "round"
    })
  )

const Thing = <M>(h: Html.H<M>, options: HuntBoardOptions<M>, index: number, width: number, height: number) => {
  const thing = options.things[index]
  const color = options.colors[index]
  if (thing === undefined || color === undefined) {
    return null
  }
  const found = options.found.includes(index)
  const cheering = options.cheering.includes(index)
  const wrong = options.wrong === index
  const scale = (thing.size / 100) * (options.wide ? 1 : AppConfig.colorHunt.tallScale)
  const x = thing.x * width
  const y = thing.y * height
  const motion = cheering
    ? "motion-safe:animate-[bounce_0.5s_ease-in-out_3]"
    : wrong
      ? "motion-safe:animate-swirl"
      : found
        ? "motion-safe:animate-[bounce_0.45s_ease-in-out_2]"
        : ""
  const onTap = options.onTap
  return h.g
    .key(`thing-${index}`)
    .class(onTap === null ? "" : "cursor-pointer")
    .attrs({
      transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
      role: "img",
      "aria-label": options.thingLabel(index),
      "data-color": color
    })
    .on("click", () => (onTap === null ? undefined : onTap(index)))
    .children(
      options.hint === index &&
        h.circle
          .key("hint")
          .class("motion-safe:animate-pulse")
          .attrs({
            r: (64 * scale).toFixed(1),
            fill: HuntDecor.ring,
            "fill-opacity": "0.35",
            stroke: HuntDecor.ring,
            "stroke-width": "8",
            "stroke-dasharray": "18 12"
          }),
      h.g.attr("transform", `scale(${scale.toFixed(3)}) rotate(${thing.tilt})`).children(
        h.g
          .key(`${index}-${found ? "found" : "idle"}-${wrong ? options.wiggles : 0}-${cheering ? "cheer" : ""}`)
          .class("[transform-box:fill-box] origin-center", motion)
          .children(
            h.circle.attrs({ r: String(AppConfig.colorHunt.hitRadius), fill: "transparent" }),
            ...ShapeArt(h, thing.kind, HuntPaints[color])
          )
      ),
      found && FoundStar(h, 100 * scale)
    )
}

export const HuntBoard = <M>(h: Html.H<M>, options: HuntBoardOptions<M>) => {
  const view = options.wide ? AppConfig.colorHunt.wide : AppConfig.colorHunt.tall
  return h.svg
    .class("block size-full select-none touch-manipulation")
    .attrs({
      viewBox: `0 0 ${view.width} ${view.height}`,
      preserveAspectRatio: "xMidYMid meet",
      role: "group",
      "aria-label": options.label
    })
    .children(
      ...HuntBackdrop(h, options.scene, view.width, view.height),
      ...options.things.map((_, index) => Thing(h, options, index, view.width, view.height))
    )
}
