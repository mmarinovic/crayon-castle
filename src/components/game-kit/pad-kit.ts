import { Mount } from "@effect/ui"
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Button, Dialog, ToggleGroup } from "@effect/ui-kit"
import { Effect, Queue, Schema, Stream } from "effect"
import type { PadState } from "../../board/symmetry-pad.ts"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { AppConfig } from "../../config.ts"
import { BrushSizes, Crayons } from "../../constants/palette.ts"
import type { SizeOption } from "../../constants/palette.ts"
import { PadGuide } from "../../constants/symmetry-drawing.ts"
import { mirrorLines, sliceAngles } from "../../engine/symmetry-drawing.ts"
import type { MirrorAxis } from "../../engine/symmetry-drawing.ts"
import type { Text } from "../../i18n/text.ts"
import { PadSettings, SymmetryPads } from "../../services/symmetry-pads.ts"
import { button, ui } from "../../styles/ui.ts"
import { BasicInks } from "../../constants/basic-colors.ts"
import type { HexColor } from "../../domain/coloring.ts"

const AttachPad = Mount.makeStream(
  "AttachPad",
  { args: { settings: PadSettings } },
  (node: HTMLElement, { settings }, changes) =>
    Stream.callback<PadState, never, SymmetryPads>(
      Effect.fnUntraced(function* (queue) {
        const pads = yield* SymmetryPads
        yield* pads
          .attach({ host: node, settings, onChange: (state) => Queue.offerUnsafe(queue, state) })
          .pipe(Effect.orDie)
        yield* Stream.runForEach(changes, (args) => pads.configure(args.settings)).pipe(Effect.forkScoped)
      })
    )
)

export const padSwatch =
  "size-12 aspect-square p-0 border-3 border-ink rounded-full transition-transform duration-120 data-pressed:z-1 data-pressed:scale-108 data-pressed:shadow-picked motion-reduce:transition-none"

export const panelLabel = "basis-full text-muted font-display text-[0.78rem] tracking-[0.08em] uppercase"

const panelRow = `flex flex-wrap items-center gap-2.5 tall:flex-nowrap tall:overflow-x-auto tall:py-1 tall:px-1 ${ui.hideScrollbar}`

const first = (value: ReadonlyArray<string>) => value[0]

const PadDrawers = ["colors", "tools"] as const
export const PadDrawerId = Schema.Literals(PadDrawers)
export type PadDrawerId = typeof PadDrawerId.Type
export const PadDrawer = Schema.NullOr(PadDrawerId)
export type PadDrawer = typeof PadDrawer.Type

export const PadLayout = <
  M,
  Head extends View.Children<M>,
  Stage extends View.Children<M>,
  Side extends View.Children<M>,
  Dock extends View.Children<M> = []
>(
  h: Html.H<M>,
  options: {
    readonly header: Head
    readonly stage: Stage
    readonly side: Side
    readonly dock?: Dock | undefined
    readonly aspect?: number
  }
) =>
  h.section
    .attr("data-playing", "")
    .class(
      "fixed inset-x-0 top-0 bottom-(--bar-space) mx-auto max-w-[calc((100dvh-var(--bar-space)-105px)*var(--board-aspect,9)+min(372px,38vw)+56px)] tall:max-w-none grid [grid-template-areas:'head_head'_'stage_side'] grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] gap-x-5 gap-y-3 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) bg-bg overscroll-none tall:[grid-template-areas:'head'_'stage'_'side'] tall:grid-cols-[minmax(0,1fr)] tall:grid-rows-[auto_minmax(0,1fr)_auto] tall:gap-y-2 tall:pt-[calc(env(safe-area-inset-top,0px)+8px)] tall:pb-[calc(env(safe-area-inset-bottom,0px)+8px)] tall:pl-[max(10px,env(safe-area-inset-left,0px))] tall:pr-[max(10px,env(safe-area-inset-right,0px))]"
    )
    .style({ "--board-aspect": options.aspect === undefined ? undefined : String(options.aspect) })
    .children(
      h.div.class("[grid-area:head] min-w-0").children(options.header),
      h.div
        .class("[grid-area:stage] relative min-h-0 min-w-0 grid place-items-center @container-size")
        .children(options.stage),
      h.div
        .class(
          `[grid-area:side] flex flex-col gap-3 w-[min(372px,38vw)] min-h-0 overflow-y-auto p-3 ${ui.panel} tall:w-auto tall:gap-2 tall:p-2 tall:overflow-visible`,
          options.dock !== undefined && "tall:hidden",
          ui.hideScrollbar
        )
        .children(options.side),
      options.dock !== undefined && h.div.class("[grid-area:side] hidden min-w-0 tall:block").children(options.dock)
    )

const dockBadge =
  "absolute -right-1.5 -bottom-1.5 grid place-items-center size-6 rounded-full border-2 border-ink bg-card text-ink"

export const PadDock = <M, C extends View.Children<M>>(h: Html.H<M>, children: C) =>
  h.div.class(`flex items-center gap-2 p-1.5 ${ui.panel}`).children(children)

export const DockSwatch = <M>(
  h: Html.H<M>,
  options: {
    readonly ink: string
    readonly label: string
    readonly open: boolean
    readonly message: M
    readonly disabled?: boolean
  }
) =>
  h.button
    .class(
      "relative flex-none size-14 p-0 border-3 border-ink rounded-full shadow-hard-3 disabled:opacity-40",
      ui.press
    )
    .attrs({
      type: "button",
      "aria-label": options.label,
      title: options.label,
      "aria-haspopup": "dialog",
      "aria-expanded": String(options.open)
    })
    .style({ background: options.ink })
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(h.span.class(dockBadge).children(Icon(h, "palette", "size-4")))

export const DockTool = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly open: boolean
    readonly message: M
    readonly children: C
    readonly disabled?: boolean
  }
) =>
  h.button
    .class(
      "relative grid place-items-center flex-none size-14 p-0.5 border-3 border-ink rounded-2xl bg-sun shadow-hard-3 disabled:opacity-40",
      ui.press
    )
    .attrs({
      type: "button",
      "aria-label": options.label,
      title: options.label,
      "aria-haspopup": "dialog",
      "aria-expanded": String(options.open)
    })
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(options.children, h.span.class(dockBadge).children(Icon(h, "more", "size-4")))

export const DockButton = <M>(
  h: Html.H<M>,
  options: {
    readonly icon: IconName
    readonly label: string
    readonly message: M
    readonly tone?: "plain" | "primary" | "done" | "warn"
    readonly disabled?: boolean
    readonly grow?: boolean
    readonly glow?: boolean
  }
) =>
  h.button
    .class(
      button(options.tone ?? "plain", "gap-2"),
      "justify-center min-h-14 text-[1.05rem] font-display disabled:opacity-40",
      options.grow === true ? "flex-1 min-w-14 px-3" : "flex-none w-14 px-0",
      options.glow === true && "outline-4 outline-offset-2 outline-sun motion-safe:animate-nudge"
    )
    .attrs({ type: "button", "aria-label": options.label, title: options.label })
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(Icon(h, options.icon), options.grow === true && h.span.class("small:sr-only").children(options.label))

export const DockSpacer = <M>(h: Html.H<M>) => h.span.class("flex-1")

export const PadDrawerSheet = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly open: boolean; readonly title: string; readonly onClose: M; readonly children: C },
  text: Text
) =>
  Dialog(h, {
    key: "pad-drawer",
    props: { open: options.open },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: () => options.onClose,
      Settled: () => undefined
    },
    view: (dialog) =>
      h.div
        .class(ui.dialogHost)
        .children(
          dialog
            .portal(h.dialog)
            ?.children(
              dialog.backdrop(h.div.class("fixed inset-0 bg-ink/25")),
              dialog
                .viewport(h.div.class(ui.drawerViewport))
                .children(
                  dialog
                    .popup(
                      h.div.class(
                        "flex flex-col gap-3 w-full max-w-[720px] max-h-[72dvh] overflow-auto px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom,0px))] border-3 border-b-0 border-ink rounded-t-5xl bg-card text-ink",
                        ui.hideScrollbar
                      )
                    )
                    .children(
                      h.div
                        .class("flex items-center gap-3")
                        .children(
                          dialog
                            .title(h.h2.class("m-0 mr-auto font-display text-[1.35rem] leading-tight"))
                            .children(options.title),
                          dialog
                            .close(
                              h.button.class(
                                "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card shadow-hard-2"
                              )
                            )
                            .attr("aria-label", text.strings.ui.close)
                            .children(Icon(h, "close"))
                        ),
                      options.children
                    )
                )
            )
        )
  })

export const DrawerRow = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly label: string; readonly children: C }
) =>
  h.div
    .class("flex flex-col gap-2")
    .attr("role", "group")
    .attr("aria-label", options.label)
    .children(
      h.span.class(panelLabel).children(options.label),
      h.div.class("flex flex-wrap gap-2.5").children(options.children)
    )

export const DrawerSwatches = <M>(
  h: Html.H<M>,
  options: {
    readonly ink: HexColor | null
    readonly onPick: (ink: HexColor) => M
    readonly disabled?: boolean
    readonly extra?: View.Input<M>
  },
  text: Text
) =>
  h.div
    .class(
      "grid grid-cols-[repeat(auto-fill,48px)] justify-between gap-2.5 p-1 transition-opacity duration-200",
      options.disabled === true && "opacity-35"
    )
    .attrs({ role: "group", "aria-label": text.strings.ui.crayons })
    .children(
      options.extra,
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

export const PadStage = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: {
    readonly settings: PadSettings
    readonly label: string
    readonly onChange: (state: PadState) => M
    readonly overlay: C
  }
) =>
  h.div.class("relative w-[min(100cqw-10px,100cqh-10px)] aspect-square max-w-full").children(
    h.div
      .class(
        "absolute inset-0 overflow-hidden border-3 border-ink rounded-3xl bg-white shadow-hard-6 touch-none select-none cursor-crosshair [-webkit-touch-callout:none]"
      )
      .attrs({ role: "img", "aria-label": options.label, "data-pad": "" })
      .onMount(AttachPad({ settings: options.settings }).pipe(Mount.map(options.onChange))),
    h.div.class("absolute inset-0 pointer-events-none rounded-3xl overflow-hidden").children(options.overlay)
  )

const guideStroke = {
  stroke: PadGuide,
  "stroke-width": "0.5",
  "stroke-dasharray": `${AppConfig.symmetryDrawing.guideDash / 10} ${AppConfig.symmetryDrawing.guideDash / 10}`,
  "stroke-linecap": "round"
} as const

const flatGuideStroke = {
  ...guideStroke,
  "stroke-width": "2",
  "stroke-dasharray": `${(AppConfig.symmetryDrawing.guideDash * 2) / 5} ${(AppConfig.symmetryDrawing.guideDash * 2) / 5}`,
  "vector-effect": "non-scaling-stroke"
} as const

export const MirrorGuides = <M>(h: Html.H<M>, axis: MirrorAxis) =>
  h.svg
    .class("size-full")
    .attrs({ viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" })
    .children(
      mirrorLines(axis).map((line) =>
        h.line
          .key(line)
          .attrs(
            line === "vertical"
              ? { x1: "50", y1: "0", x2: "50", y2: "100", ...flatGuideStroke }
              : { x1: "0", y1: "50", x2: "100", y2: "50", ...flatGuideStroke }
          )
      )
    )

export const SliceGuides = <M>(h: Html.H<M>, slices: number) =>
  h.svg
    .class("size-full")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.circle.attrs({ cx: "50", cy: "50", r: "1.2", fill: PadGuide }),
      sliceAngles(slices).map((angle) =>
        h.line.key(String(angle)).attrs({
          x1: "50",
          y1: "50",
          x2: String(50 + Math.cos(angle) * 75),
          y2: String(50 + Math.sin(angle) * 75),
          ...guideStroke
        })
      )
    )

export const ToggleTile = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly pressed: boolean; readonly label: string; readonly message: M; readonly children: C }
) =>
  h.button
    .class(
      "grid place-items-center size-14 p-1 border-3 border-ink rounded-2xl shadow-hard-3",
      ui.press,
      options.pressed ? "bg-sun" : "bg-card"
    )
    .attrs({
      type: "button",
      "aria-pressed": String(options.pressed),
      "aria-label": options.label,
      title: options.label
    })
    .on("click", options.message)
    .children(options.children)

export const TileRow = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly label: string; readonly children: C }
) =>
  h.div
    .class(panelRow)
    .attr("role", "group")
    .attr("aria-label", options.label)
    .children(h.span.class(panelLabel, "tall:hidden").children(options.label), options.children)

export const CrayonPicker = <M>(
  h: Html.H<M>,
  options: {
    readonly ink: HexColor | null
    readonly onPick: (ink: HexColor) => M
    readonly extra?: View.Input<M>
  },
  text: Text
) => {
  const inks = Crayons.map((crayon) => crayon.ink)
  return ToggleGroup(h, {
    key: "pad-crayons",
    props: { value: options.ink === null ? [] : [options.ink], items: inks.map((value) => ({ value })) },
    onEmit: ({ value }) => {
      const picked = inks.find((candidate) => candidate === first(value))
      return picked ? options.onPick(picked) : undefined
    },
    view: (toggleGroup) =>
      toggleGroup
        .root(
          h.div
            .class(
              "grid grid-cols-[repeat(auto-fill,48px)] gap-2 p-1 tall:grid-flow-col tall:grid-cols-none tall:grid-rows-[repeat(2,48px)] tall:auto-cols-[48px] tall:gap-x-3 tall:overflow-x-auto tall:py-1.5 tall:px-2",
              ui.hideScrollbar
            )
            .attr("aria-label", text.strings.ui.crayons)
        )
        .children(
          options.extra,
          Crayons.map((crayon) =>
            toggleGroup
              .item({
                element: h.button.class(
                  padSwatch,
                  crayon.neon === true && "[&:not([data-pressed])]:shadow-[0_0_12px_2px_var(--glow)]"
                ),
                value: crayon.ink
              })
              .attr("aria-label", text.strings.crayons[crayon.id])
              .style({ background: crayon.ink, "--glow": crayon.ink })
          )
        )
  })
}

export const SizePicker = <M>(
  h: Html.H<M>,
  options: {
    readonly key?: string
    readonly label: string
    readonly current: number
    readonly sizes?: ReadonlyArray<SizeOption>
    readonly onPick: (px: number) => M
  },
  text: Text
) => {
  const sizes = options.sizes ?? BrushSizes
  return ToggleGroup(h, {
    key: options.key ?? "pad-sizes",
    props: { value: [String(options.current)], items: sizes.map((size) => ({ value: String(size.px) })) },
    onEmit: ({ value }) => {
      const picked = first(value)
      return options.onPick(picked ? Number(picked) : options.current)
    },
    view: (toggleGroup) =>
      toggleGroup.root(h.div.class(panelRow).attr("aria-label", options.label)).children(
        h.span.class(panelLabel, "tall:hidden").children(options.label),
        sizes.map((size) =>
          toggleGroup
            .item({
              element: h.button.class(`grid place-items-center size-12 ${ui.tile} data-pressed:bg-sun`),
              value: String(size.px)
            })
            .attr("aria-label", text.strings.sizes[size.id])
            .children(h.i.class("block rounded-full bg-ink").style({ width: `${size.dot}px`, height: `${size.dot}px` }))
        )
      )
  })
}

export const PadAction = <M>(
  h: Html.H<M>,
  options: {
    readonly icon: IconName
    readonly label: string
    readonly message: M
    readonly tone?: "plain" | "primary" | "done" | "warn"
    readonly disabled?: boolean
    readonly glow?: boolean
    readonly wide?: boolean
    readonly iconOnly?: boolean
  }
) =>
  h.button
    .class(
      button(options.tone ?? "plain", "gap-2"),
      "min-h-13 justify-center text-[1.05rem] disabled:opacity-40 tall:min-h-12 tall:px-3",
      options.glow === true && "my-2 outline-4 outline-offset-4 outline-sun motion-safe:animate-bounce",
      options.wide === true && "flex-1",
      options.iconOnly === true && "flex-none w-14 px-0 tall:w-14"
    )
    .attrs({ type: "button", "aria-label": options.label, title: options.label })
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(
      Icon(h, options.icon),
      h.span
        .class(options.iconOnly === true ? "sr-only" : options.wide === true ? "" : "compact:sr-only")
        .children(options.label)
    )

export const PadActions = <M, C extends View.Children<M>>(h: Html.H<M>, children: C) =>
  h.div
    .class("sticky bottom-0 z-10 flex gap-2.5 mt-auto pt-2 bg-card tall:static tall:mt-0 tall:pt-0 tall:bg-transparent")
    .children(children)

export const StartOverDialog = <M>(
  h: Html.H<M>,
  options: {
    readonly open: boolean
    readonly body: string
    readonly onOpen: M
    readonly onClose: M
    readonly onConfirm: M
  },
  text: Text
) =>
  Dialog(h, {
    key: "pad-start-over",
    props: { open: options.open },
    onEmit: {
      RequestedOpen: () => options.onOpen,
      RequestedClose: () => options.onClose,
      Settled: () => undefined
    },
    view: (dialog) =>
      h.div
        .class(ui.dialogHost)
        .children(
          dialog
            .portal(h.dialog)
            ?.children(
              dialog.backdrop(h.div.class(ui.dialogBackdrop)),
              dialog
                .viewport(h.div.class(ui.dialogViewport))
                .children(
                  dialog
                    .popup(h.div.class(ui.dialog))
                    .children(
                      dialog.title(h.h2.class(ui.dialogTitle)).children(text.strings.ui.startOver),
                      dialog.description(h.p.class(ui.dialogText)).children(options.body),
                      h.div
                        .class(ui.dialogActions)
                        .children(
                          Button(h, { onPress: options.onConfirm })
                            .class(button("warn"))
                            .children(Icon(h, "trash"), h.span(text.strings.ui.startOverConfirm)),
                          dialog.close(h.button.class(button())).children(text.strings.ui.cancel)
                        )
                    )
                )
            )
        )
  })

export interface FinishedOptions<M> {
  readonly notice: string | null
  readonly canSave: boolean
  readonly canPrint: boolean
  readonly again: string
  readonly keep: string
  readonly onSave: M
  readonly onPrint: M
  readonly onAgain: M
  readonly onKeep: M
}

export const FinishedPanel = <M>(h: Html.H<M>, options: FinishedOptions<M>, text: Text) =>
  h.div
    .class("flex flex-col gap-3 tall:gap-2")
    .attr("role", "status")
    .children(
      h.div
        .class("flex items-center gap-3")
        .children(
          h.span
            .class(
              "grid place-items-center flex-none size-14 rounded-full border-3 border-ink bg-sun shadow-hard-3 motion-safe:animate-swirl tall:size-12"
            )
            .children(Icon(h, "sparkle", "size-7")),
          h.div
            .class("flex flex-col min-w-0")
            .children(
              h.h2
                .class("m-0 font-display text-[1.5rem] leading-tight tall:text-[1.25rem]")
                .children(text.strings.ui.finishedTitle),
              h.p.class("m-0 text-muted text-[0.95rem]").children(options.notice ?? text.strings.ui.finishedBody)
            )
        ),
      h.div.class("grid grid-cols-1 gap-2.5 tall:grid-cols-2").children(
        options.canSave &&
          PadAction(h, {
            icon: "download",
            label: text.strings.ui.savePicture,
            message: options.onSave,
            tone: "primary"
          }),
        options.canPrint &&
          PadAction(h, { icon: "printer", label: text.strings.ui.printPicture, message: options.onPrint }),
        PadAction(h, { icon: "plus", label: options.again, message: options.onAgain }),
        PadAction(h, { icon: "brush", label: options.keep, message: options.onKeep, tone: "done" })
      )
    )

export const PadHint = <M>(h: Html.H<M>, message: string) =>
  h.p
    .class(
      "absolute left-1/2 bottom-[6%] -translate-x-1/2 w-max max-w-[88%] m-0 px-4 py-2 border-3 border-ink rounded-full bg-sun font-display text-[1.1rem] text-center text-balance shadow-hard-3 pointer-events-none"
    )
    .attr("role", "status")
    .children(message)

export const startInk = (ink: string): HexColor =>
  Crayons.find((crayon) => crayon.ink === ink)?.ink ?? Crayons[0]?.ink ?? BasicInks.red

export const startBrushSize = (px: number): number =>
  BrushSizes.find((size) => size.px === px)?.px ?? BrushSizes[1]?.px ?? 28
