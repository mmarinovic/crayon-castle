import { Component, Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Queue, Stream } from "effect"
import { drawBrushPreview } from "../../board/magic-brush-pad.ts"
import type { MagicPadState } from "../../board/magic-brush-pad.ts"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { MagicPaperSwatches } from "../../constants/magic-brushes.ts"
import { BrushSizes, Crayons } from "../../constants/palette.ts"
import { BrushIds, PaperIds } from "../../engine/magic-brushes.ts"
import type { BrushId, PaperId } from "../../engine/magic-brushes.ts"
import type { Text } from "../../i18n/text.ts"
import { MagicBrushPads, MagicSettings } from "../../services/magic-brush-pads.ts"
import { ui } from "../../styles/ui.ts"
import { padSwatch } from "./pad-kit.ts"
import type { HexColor } from "../../domain/coloring.ts"

const AttachMagicPad = Mount.makeStream(
  "AttachMagicPad",
  { args: { settings: MagicSettings } },
  (node: HTMLElement, { settings }, changes) =>
    Stream.callback<MagicPadState, never, MagicBrushPads>(
      Effect.fnUntraced(function* (queue) {
        const pads = yield* MagicBrushPads
        yield* pads
          .attach({ host: node, settings, onChange: (state) => Queue.offerUnsafe(queue, state) })
          .pipe(Effect.orDie)
        yield* Stream.runForEach(changes, (args) => pads.configure(args.settings)).pipe(Effect.forkScoped)
      })
    )
)

const DrawBrushPreview = Mount.make(
  "DrawBrushPreview",
  { args: { brush: MagicSettings.fields.brush, ink: MagicSettings.fields.ink, paper: MagicSettings.fields.paper } },
  (node: HTMLCanvasElement, args, changes) =>
    Effect.sync(() => drawBrushPreview(node, args.brush, args.ink, args.paper)).pipe(
      Effect.andThen(
        Stream.runForEach(changes, (next) =>
          Effect.sync(() => drawBrushPreview(node, next.brush, next.ink, next.paper))
        )
      ),
      Effect.as(Component.noop)
    )
)

export const MagicStage = <M>(
  h: Html.H<M>,
  options: {
    readonly settings: MagicSettings
    readonly label: string
    readonly onChange: (state: MagicPadState) => M
  }
) =>
  h.div
    .class(
      "relative max-w-full max-h-full overflow-hidden border-3 border-ink rounded-3xl bg-white shadow-hard-6 touch-none select-none cursor-crosshair [-webkit-touch-callout:none]"
    )
    .attrs({ role: "img", "aria-label": options.label, "data-magic-pad": "" })
    .onMount(AttachMagicPad({ settings: options.settings }).pipe(Mount.map(options.onChange)))

export const StageHint = <M>(h: Html.H<M>, message: string) =>
  h.p
    .class(
      "absolute left-1/2 top-1/2 -translate-1/2 w-max max-w-[80%] m-0 px-5 py-2.5 border-3 border-ink rounded-full bg-sun font-display text-[1.2rem] text-center text-balance shadow-hard-3 pointer-events-none motion-safe:animate-bounce"
    )
    .attr("role", "status")
    .children(message)

const tilePress =
  "transition-transform duration-150 active:scale-95 motion-reduce:transition-none aria-pressed:bg-sun aria-pressed:-rotate-2 aria-pressed:scale-105 aria-pressed:shadow-hard"

export const BrushTiles = <M>(
  h: Html.H<M>,
  options: {
    readonly current: BrushId
    readonly ink: HexColor
    readonly paper: PaperId
    readonly wrap?: boolean
    readonly onPick: (brush: BrushId) => M
  },
  text: Text
) => {
  const names = text.strings.games["magic-brushes"].brushNames
  return h.div
    .class(
      options.wrap === true
        ? "grid grid-cols-4 gap-2.5 p-1"
        : "grid grid-cols-4 gap-2 p-1 tall:flex tall:gap-2.5 tall:overflow-x-auto tall:px-1.5 tall:py-1.5",
      ui.hideScrollbar
    )
    .attrs({ role: "group", "aria-label": text.strings.games["magic-brushes"].brushes })
    .children(
      BrushIds.map((brush) =>
        h.button
          .key(brush)
          .class(
            `relative h-[60px] p-1 ${ui.tile}`,
            options.wrap !== true && "tall:flex-none tall:w-[72px] tall:h-14",
            tilePress
          )
          .attrs({
            type: "button",
            "aria-pressed": String(options.current === brush),
            "aria-label": names[brush],
            title: names[brush]
          })
          .on("click", options.onPick(brush))
          .children(
            h.canvas
              .class("block size-full rounded-[10px] pointer-events-none")
              .attr("aria-hidden", "true")
              .onMount(DrawBrushPreview({ brush, ink: options.ink, paper: options.paper })),
            brush === "eraser" &&
              h.span
                .class(
                  "absolute inset-1 grid place-items-center pointer-events-none",
                  options.paper === "black" ? "text-white" : "text-ink"
                )
                .children(Icon(h, "eraser", "size-8"))
          )
      )
    )
}

export const BrushFace = <M>(
  h: Html.H<M>,
  options: { readonly brush: BrushId; readonly ink: HexColor; readonly paper: PaperId }
) =>
  h.span.class("relative block size-full overflow-hidden rounded-[10px] pointer-events-none").children(
    h.canvas
      .key(options.brush)
      .class("block size-full")
      .attr("aria-hidden", "true")
      .onMount(DrawBrushPreview({ brush: options.brush, ink: options.ink, paper: options.paper })),
    options.brush === "eraser" &&
      h.span
        .class("absolute inset-0 grid place-items-center", options.paper === "black" ? "text-white" : "text-ink")
        .children(Icon(h, "eraser", "size-7"))
  )

export const ColorSwatches = <M>(
  h: Html.H<M>,
  options: { readonly ink: HexColor; readonly disabled: boolean; readonly onPick: (ink: HexColor) => M },
  text: Text
) =>
  h.div
    .class(
      "grid grid-cols-[repeat(auto-fill,48px)] justify-between gap-2 p-1 transition-opacity duration-200 tall:flex tall:gap-2.5 tall:overflow-x-auto tall:py-1.5 tall:px-2",
      ui.hideScrollbar,
      options.disabled && "opacity-35"
    )
    .attrs({ role: "group", "aria-label": text.strings.ui.crayons })
    .children(
      Crayons.map((crayon) =>
        h.button
          .key(crayon.ink)
          .class(
            padSwatch,
            "flex-none",
            options.ink === crayon.ink && "z-1 scale-108 shadow-picked",
            crayon.neon === true && options.ink !== crayon.ink && "shadow-[0_0_12px_2px_var(--glow)]"
          )
          .attrs({
            type: "button",
            "aria-pressed": String(options.ink === crayon.ink),
            "aria-label": text.strings.crayons[crayon.id]
          })
          .style({ background: crayon.ink, "--glow": crayon.ink })
          .on("click", options.onPick(crayon.ink))
      )
    )

const squareButton = `grid place-items-center flex-none size-12 ${ui.tile} transition-transform duration-120 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none disabled:opacity-40 aria-pressed:bg-sun`

export const SizeButtons = <M>(
  h: Html.H<M>,
  options: { readonly current: number; readonly onPick: (px: number) => M },
  text: Text
) =>
  h.div
    .class("flex gap-2")
    .attrs({ role: "group", "aria-label": text.strings.ui.size })
    .children(
      BrushSizes.map((size) =>
        h.button
          .key(size.id)
          .class(squareButton)
          .attrs({
            type: "button",
            "aria-pressed": String(options.current === size.px),
            "aria-label": text.strings.sizes[size.id]
          })
          .on("click", options.onPick(size.px))
          .children(h.i.class("block rounded-full bg-ink").style({ width: `${size.dot}px`, height: `${size.dot}px` }))
      )
    )

export const PaperButtons = <M>(
  h: Html.H<M>,
  options: { readonly current: PaperId; readonly onPick: (paper: PaperId) => M },
  text: Text
) => {
  const strings = text.strings.games["magic-brushes"]
  return h.div
    .class("flex gap-2 justify-between tall:justify-start")
    .attrs({ role: "group", "aria-label": strings.paper })
    .children(
      PaperIds.map((paper) =>
        h.button
          .key(paper)
          .class(
            "grid place-items-center flex-none w-[60px] h-12 border-3 border-ink rounded-2xl shadow-hard-3 transition-transform duration-120 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none tall:w-14",
            options.current === paper && "outline-4 outline-offset-2 outline-sun -rotate-2"
          )
          .attrs({
            type: "button",
            "aria-pressed": String(options.current === paper),
            "aria-label": strings.paperNames[paper],
            title: strings.paperNames[paper]
          })
          .style({ background: MagicPaperSwatches[paper] })
          .on("click", options.onPick(paper))
          .children(
            options.current === paper &&
              h.span
                .class("grid place-items-center size-6 rounded-full border-2 border-ink bg-sun")
                .children(Icon(h, "check", "size-4"))
          )
      )
    )
}

export const IconButton = <M>(
  h: Html.H<M>,
  options: { readonly icon: IconName; readonly label: string; readonly message: M; readonly disabled: boolean }
) =>
  h.button
    .class(squareButton)
    .attrs({ type: "button", "aria-label": options.label, title: options.label })
    .disabled(options.disabled)
    .on("click", options.message)
    .children(Icon(h, options.icon))
