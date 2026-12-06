import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { InkPalettes, InkStage } from "../../../constants/ink-press.ts"
import type { InkPlate } from "../../../constants/ink-press.ts"
import type { Ink, Pose, Shape } from "../../../engine/ink-press.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"

const ShapePaths: Record<Shape, string> = {
  circle: "M -1 0 A 1 1 0 1 0 1 0 A 1 1 0 1 0 -1 0 Z",
  square: "M -0.82 -0.82 H 0.82 V 0.82 H -0.82 Z",
  triangle: "M 0 -1 L 1 0.8 L -1 0.8 Z",
  bar: "M -1 -0.4 H 1 V 0.4 H -1 Z",
  crescent: "M -0.798 -0.602 A 1 1 0 1 0 0.798 -0.602 A 0.8 0.8 0 1 1 -0.798 -0.602 Z",
  leaf: "M 0 -1.01 A 1.15 1.15 0 0 1 0 1.01 A 1.15 1.15 0 0 1 0 -1.01 Z"
}

const inkFill = (ink: Ink): string => (ink === "paper" ? InkPalettes.paper : InkPalettes[ink])

const placement = (pose: { readonly x: number; readonly y: number; readonly turn: number }, size: number) =>
  `translate(${pose.x}px, ${pose.y}px) rotate(${pose.turn * 90}deg) scale(${size})`

const plateLabel = (text: Text, plate: InkPlate, onTable: boolean): string => {
  const strings = text.strings.games["ink-press"]
  return fill(onTable ? strings.onTable : strings.stamp, {
    color: strings.inks[plate.ink],
    shape: strings.shapes[plate.shape]
  })
}

interface PlateLook {
  readonly key: string
  readonly index: number | null
  readonly moving: boolean
  readonly lifted: boolean
  readonly print: boolean
}

const PlateShape = <M>(h: Html.H<M>, plate: InkPlate, pose: Pose, look: PlateLook) => {
  const paper = plate.ink === "paper"
  const edge = paper && !look.print
  return h.g
    .key(look.key)
    .class(
      !paper && "mix-blend-multiply",
      !look.moving && "transition-transform duration-200 ease-out motion-reduce:transition-none",
      look.index !== null && "cursor-grab"
    )
    .style({ transform: placement(pose, plate.size * (look.lifted ? 1.06 : 1)), transformOrigin: "0 0" })
    .attr("data-plate", look.index === null ? undefined : String(look.index))
    .children(
      h.path.attrs({
        d: ShapePaths[plate.shape],
        fill: inkFill(plate.ink),
        "fill-opacity": paper || look.print ? "1" : "0.92",
        stroke: edge ? InkStage.maskEdge : "none",
        "stroke-width": String(0.07 / plate.size),
        "stroke-dasharray": edge ? `${0.14 / plate.size} ${0.1 / plate.size}` : "none"
      }),
      plate.fixed === true &&
        !look.print &&
        h.circle.attrs({ r: String(0.1 / plate.size), fill: InkStage.guide, opacity: "0.5" })
    )
}

const Guide = <M>(h: Html.H<M>, plate: InkPlate, key: string, strong: boolean) =>
  h.g
    .key(key)
    .style({ transform: placement(plate.target, plate.size), transformOrigin: "0 0" })
    .children(
      h.path.class(strong ? "motion-safe:animate-pulse" : "").attrs({
        d: ShapePaths[plate.shape],
        fill: "none",
        stroke: plate.ink === "paper" ? InkStage.guide : inkFill(plate.ink),
        "stroke-width": String((strong ? 0.13 : 0.09) / plate.size),
        "stroke-dasharray": `${0.2 / plate.size} ${0.15 / plate.size}`,
        "stroke-linecap": "round"
      }),
      h.path.attrs({
        d: ShapePaths[plate.shape],
        fill: "none",
        stroke: InkStage.guide,
        "stroke-width": String(0.025 / plate.size),
        opacity: "0.35"
      })
    )

export interface PrintOptions {
  readonly grid: number
  readonly plates: ReadonlyArray<InkPlate>
  readonly poses: ReadonlyArray<Pose | null>
}

const ordered = (plates: ReadonlyArray<InkPlate>) =>
  plates
    .map((plate, index) => ({ plate, index }))
    .sort((a, b) => Number(a.plate.ink === "paper") - Number(b.plate.ink === "paper"))

const PrintLayers = <M>(h: Html.H<M>, options: PrintOptions) =>
  h.g.children(
    h.rect.attrs({ width: String(options.grid), height: String(options.grid), rx: "0.35", fill: InkPalettes.paper }),
    h.g.class("isolate").children(
      ordered(options.plates).map(({ plate, index }) => {
        const pose = options.poses[index]
        return pose === null || pose === undefined
          ? null
          : PlateShape(h, plate, pose, { key: `print-${index}`, index: null, moving: true, lifted: false, print: true })
      })
    )
  )

export const PrintArt = <M>(h: Html.H<M>, options: PrintOptions, label: string) =>
  h.svg
    .class("block size-full")
    .attrs({ viewBox: `0 0 ${options.grid} ${options.grid}`, role: "img", "aria-label": label })
    .children(PrintLayers(h, options))

export interface BedOptions {
  readonly grid: number
  readonly plates: ReadonlyArray<InkPlate>
  readonly poses: ReadonlyArray<Pose | null>
  readonly shown: ReadonlyArray<Pose | null>
  readonly dragging: number | null
  readonly guides: ReadonlyArray<number>
  readonly strongGuide: number | null
  readonly printed: boolean
  readonly rolling: boolean
  readonly ready: boolean
  readonly label: string
}

export const PressBed = <M>(h: Html.H<M>, options: BedOptions) => {
  const g = options.grid
  return h.div
    .class(
      "relative isolate aspect-square w-[min(100cqw,100cqh)] border-4 border-ink rounded-5xl shadow-hard-5 transition-[outline-color] compact:shadow-hard-3 compact:rounded-3xl",
      options.ready && !options.printed ? "outline-4 outline-offset-4 outline-sun" : "outline-transparent"
    )
    .style({ background: `linear-gradient(160deg, ${InkStage.glass}, ${InkStage.glassEdge})` })
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      h.svg
        .class("absolute inset-[4%] size-[92%] overflow-visible z-10")
        .attrs({ viewBox: `0 0 ${g} ${g}`, "aria-hidden": "true", "data-bed": "true" })
        .children(
          options.printed
            ? h.g
                .key("printed")
                .class("motion-safe:animate-swirl")
                .style({ transformOrigin: `${g / 2}px ${g / 2}px` })
                .children(PrintLayers(h, { grid: g, plates: options.plates, poses: options.poses }))
            : h.g.key("table").children(
                h.rect.attrs({ width: String(g), height: String(g), rx: "0.35", fill: InkStage.paper }),
                h.g.children(
                  Array.from({ length: (g - 1) * (g - 1) }, (_, index) =>
                    h.circle.key(`dot-${index}`).attrs({
                      cx: String((index % (g - 1)) + 1),
                      cy: String(Math.floor(index / (g - 1)) + 1),
                      r: "0.05",
                      fill: InkStage.grid
                    })
                  )
                ),
                h.g.children(
                  options.guides.map((index) => {
                    const plate = options.plates[index]
                    return plate === undefined ? null : Guide(h, plate, `guide-${index}`, options.strongGuide === index)
                  })
                ),
                h.g.class("isolate").children(
                  ordered(options.plates).map(({ plate, index }) => {
                    const pose = options.shown[index]
                    if (pose === null || pose === undefined) {
                      return null
                    }
                    return PlateShape(h, plate, pose, {
                      key: `plate-${index}`,
                      index: plate.fixed === true ? null : index,
                      moving: options.dragging === index,
                      lifted: options.dragging === index,
                      print: false
                    })
                  })
                )
              )
        ),
      options.printed &&
        h.div
          .key("shine")
          .class("absolute inset-0 z-20 pointer-events-none overflow-hidden rounded-4xl")
          .children(
            h.span.class(
              "absolute inset-y-0 -inset-x-1/2 bg-linear-[105deg] from-transparent from-35% via-white/80 via-50% to-transparent to-65% motion-safe:animate-reveal-shine motion-reduce:hidden"
            )
          ),
      options.rolling &&
        h.div
          .key("roller")
          .class("absolute inset-0 z-20 pointer-events-none overflow-hidden rounded-4xl")
          .children(
            h.div
              .class("absolute inset-y-0 left-0 w-full motion-safe:animate-reveal-shine motion-reduce:hidden")
              .children(
                h.div
                  .class(
                    "absolute inset-y-[-2%] left-1/2 -translate-x-1/2 w-[13%] rounded-full border-4 border-ink shadow-hard-3"
                  )
                  .style({
                    background: `linear-gradient(90deg, ${InkStage.roller}, ${InkStage.rollerShine} 45%, ${InkStage.roller})`
                  })
              )
          )
    )
}

export interface RackOptions<M> {
  readonly plates: ReadonlyArray<InkPlate>
  readonly poses: ReadonlyArray<Pose | null>
  readonly turns: ReadonlyArray<number>
  readonly dragging: number | null
  readonly hint: number | null
  readonly label: string
  readonly onKey: (index: number) => M
}

export const PlateRack = <M>(h: Html.H<M>, options: RackOptions<M>, text: Text) => {
  const max = Math.max(...options.plates.map((item) => item.size))
  return h.div
    .class(
      "flex flex-wrap content-start justify-center gap-2.5 p-2.5 border-3 border-ink rounded-4xl bg-card shadow-hard-3 compact:flex-nowrap compact:gap-2 compact:p-2"
    )
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      h.span
        .key("rack-label")
        .class("basis-full text-center font-display text-[0.95rem] leading-tight compact:hidden")
        .attr("aria-hidden", "true")
        .children(options.label),
      options.plates.map((plate, index) => {
        if (plate.fixed === true) {
          return null
        }
        const away = options.poses[index] !== null || options.dragging === index
        const hinted = options.hint === index && !away
        return h.button
          .key(`rack-${index}`)
          .class(
            "relative grid place-items-center size-[76px] rounded-2xl border-3 border-dashed transition-transform duration-150 active:scale-95 motion-reduce:transition-none compact:size-[60px]",
            away ? "border-line bg-snow" : hinted ? "border-sun bg-butter" : "border-transparent bg-lilac"
          )
          .attrs({
            type: "button",
            "data-plate": away ? undefined : String(index),
            "aria-label": plateLabel(text, plate, away)
          })
          .disabled(away)
          .on("click", (payload) => (payload.pointerType === "" ? options.onKey(index) : undefined))
          .children(
            !away &&
              h.svg
                .class("pointer-events-none")
                .style({ width: `${(plate.size / max) * 84}%`, height: `${(plate.size / max) * 84}%` })
                .attrs({ viewBox: "-1.1 -1.1 2.2 2.2", "aria-hidden": "true" })
                .children(
                  h.g.style({ transform: `rotate(${(options.turns[index] ?? 0) * 90}deg)` }).children(
                    h.path.attrs({
                      d: ShapePaths[plate.shape],
                      fill: inkFill(plate.ink),
                      stroke: plate.ink === "paper" ? InkStage.maskEdge : "none",
                      "stroke-width": "0.08",
                      "stroke-dasharray": plate.ink === "paper" ? "0.16 0.12" : "none"
                    })
                  )
                ),
            hinted &&
              h.span
                .class(
                  "absolute -top-2 -right-2 text-sun drop-shadow-[2px_2px_0_var(--color-ink)] motion-safe:animate-bounce"
                )
                .children(Icon(h, "sparkle", "size-7"))
          )
      })
    )
}
