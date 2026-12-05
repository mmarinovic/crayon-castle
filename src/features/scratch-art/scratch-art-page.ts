import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { cueIf } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { FinishPadDrawing, RevealPad, SavePadDrawing, SymmetryPadLayer } from "../../commands/symmetry-pad.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { BrushSizes } from "../../constants/palette.ts"
import type { SizeOption } from "../../constants/palette.ts"
import { ScratchBackdrops, ScratchPreviews } from "../../constants/symmetry-drawing.ts"
import type { ScratchBackdrop } from "../../constants/symmetry-drawing.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { Preferences } from "../../domain/preferences.ts"
import { fill, saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { ui } from "../../styles/ui.ts"
import {
  DockButton,
  DockTool,
  FinishedPanel,
  PadAction,
  PadActions,
  PadDock,
  PadDrawer,
  PadDrawerId,
  PadDrawerSheet,
  PadHint,
  PadLayout,
  PadStage,
  SizePicker,
  StartOverDialog
} from "../../components/game-kit/pad-kit.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { appPictureId } from "../../domain/gallery.ts"

const Backdrop = Schema.Literals(ScratchBackdrops)

const ScratchArtMessage = UiSchema.TaggedEnum({
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedBackdrop: { backdrop: Backdrop },
  PickedTipSize: { px: Schema.Number },
  ChangedPad: { strokes: Schema.Number, coverage: Schema.Number },
  ClickedRevealAll: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedDone: {},
  SucceededFinishPadDrawing: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishPadDrawing: {},
  ClickedSaveDrawing: {},
  SucceededSavePadDrawing: {},
  FailedSavePadDrawing: { reason: SaveFailureReason },
  ClickedPrintDrawing: {},
  ClickedNewCard: {},
  ClickedKeepScratching: {}
})
type ScratchArtMessage = typeof ScratchArtMessage.Type

const pictureId = "scratch-art"

const config = AppConfig.symmetryDrawing.scratch

const TipSizes: ReadonlyArray<SizeOption> = config.tipSizes.map((px, index) => ({
  px,
  id: BrushSizes[index]?.id ?? "medium-brush",
  dot: BrushSizes[index]?.dot ?? 13
}))

const isReady = (coverage: number) => coverage >= config.revealAt

const backdropName = (text: Text, backdrop: ScratchBackdrop): string => text.strings.games[pictureId][backdrop]

const BackdropCard = (h: Html.H<ScratchArtMessage>, backdrop: ScratchBackdrop, text: Text) =>
  h.button
    .key(backdrop)
    .class(
      ui.card,
      "bg-card items-stretch narrow:flex-row narrow:items-center narrow:gap-4",
      "focus-visible:outline-4 focus-visible:outline-sky"
    )
    .attrs({ type: "button", "aria-label": backdropName(text, backdrop) })
    .on("click", ScratchArtMessage.PickedBackdrop({ backdrop }))
    .children(
      h.span
        .class(
          "relative block aspect-square overflow-hidden rounded-xl border-3 border-ink bg-ink narrow:w-28 narrow:flex-none"
        )
        .children(
          h.span.class("absolute inset-0").style({ background: ScratchPreviews[backdrop] }),
          h.span.class("absolute inset-0 bg-ink [clip-path:polygon(0_78%,100%_42%,100%_100%,0_100%)]"),
          h.span
            .class("absolute right-2 bottom-2 grid place-items-center size-10 rounded-full bg-sun border-3 border-ink")
            .children(Icon(h, "scratch", "size-5"))
        ),
      h.span.class(ui.cardName, "text-center text-[1.4rem] narrow:text-left").children(backdropName(text, backdrop))
    )

const Meter = (h: Html.H<ScratchArtMessage>, coverage: number, text: Text) => {
  const share = Math.min(1, coverage / config.revealAt)
  const percent = Math.round(coverage * 100)
  return h.div.class("flex flex-col gap-1.5").children(
    h.div
      .class("relative h-7 overflow-hidden border-3 border-ink rounded-full bg-snow")
      .attrs({
        role: "progressbar",
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "aria-valuenow": String(percent),
        "aria-label": fill(text.strings.games[pictureId].progress, { percent })
      })
      .children(
        h.div
          .class("h-full bg-sun border-r-3 border-ink transition-[width] duration-300 motion-reduce:transition-none")
          .style({ width: `${Math.max(share * 100, 6)}%` })
      ),
    h.p
      .class("m-0 font-display text-[1.05rem] leading-tight text-balance")
      .attr("role", "status")
      .children(isReady(coverage) ? text.strings.games[pictureId].ready : text.strings.games[pictureId].keepScratching)
  )
}

export const ScratchArtPage = Html.component({
  name: "ScratchArtPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    backdrop: Schema.NullOr(Backdrop),
    tipSize: Schema.Number,
    coverage: Schema.Number,
    strokes: Schema.Number,
    revealed: Schema.Boolean,
    startOverOpen: Schema.Boolean,
    finishedOpen: Schema.Boolean,
    finished: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    drawer: PadDrawer
  }),
  message: ScratchArtMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: () => ({
      backdrop: null,
      tipSize: config.defaultTip,
      coverage: 0,
      strokes: 0,
      revealed: false,
      startOverOpen: false,
      finishedOpen: false,
      finished: null,
      notice: null,
      drawer: null
    }),
    update: {
      OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
      ClosedDrawer: ($) => $.evolve({ drawer: null }),
      PickedBackdrop: ($, { backdrop }) => {
        const step = $.evolve({
          backdrop,
          coverage: 0,
          strokes: 0,
          revealed: false,
          finishedOpen: false,
          notice: null
        })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      PickedTipSize: ($, { px }) => $.evolve({ tipSize: px, drawer: null }),
      ChangedPad: ($, { strokes, coverage }) => {
        const step = $.evolve({ strokes, coverage })
        const crossed = !isReady($.model.coverage) && isReady(coverage) && !$.model.revealed
        return step.run(...cueIf(crossed && $.props.preferences.sound, "blip"))
      },
      ClickedRevealAll: ($) => {
        const step = $.evolve({ revealed: true, coverage: 1 }).run(RevealPad.make()).run(Celebrate.make())
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      },
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) => $.evolve({ startOverOpen: false, backdrop: null, notice: null }),
      ClickedDone: ($) =>
        $.run(
          FinishPadDrawing.make({
            pictureId: appPictureId(pictureId),
            name: textFor($.props.preferences.language).strings.apps[pictureId].name
          }).pipe(
            Command.match({
              onSuccess: ({ image, droppedOldest }) =>
                ScratchArtMessage.SucceededFinishPadDrawing({ image, droppedOldest }),
              onFailure: () => ScratchArtMessage.FailedFinishPadDrawing()
            })
          )
        ),
      SucceededFinishPadDrawing: ($, { image, droppedOldest }) => {
        const step = $.evolve({
          finished: image,
          finishedOpen: true,
          notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
        }).run(Celebrate.make())
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      },
      FailedFinishPadDrawing: ($) =>
        $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedSaveDrawing: ($) =>
        $.run(
          SavePadDrawing.make({ name: textFor($.props.preferences.language).strings.apps[pictureId].name }).pipe(
            Command.match({
              onSuccess: () => ScratchArtMessage.SucceededSavePadDrawing(),
              onFailure: (error) => ScratchArtMessage.FailedSavePadDrawing({ reason: error.reason })
            })
          )
        ),
      SucceededSavePadDrawing: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSavePadDrawing: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintDrawing: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedNewCard: ($) => $.evolve({ finishedOpen: false, backdrop: null, notice: null }),
      ClickedKeepScratching: ($) => $.evolve({ finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const header = GameHeader(h, {
        text,
        title: text.strings.apps[pictureId].name,
        speak: { text: text.strings.games[pictureId].intro, preferences: h.props.preferences }
      })
      if (model.backdrop === null) {
        return h.main
          .class(
            "flex flex-col gap-5 min-h-dvh max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pl-(--gutter-left) pr-(--gutter-right)"
          )
          .children(
            header,
            h.h2
              .class("m-0 font-display text-[clamp(1.4rem,3.4vw,2rem)] text-center text-balance")
              .children(strings.pickTitle),
            h.div
              .class("grid grid-cols-3 gap-6 narrow:grid-cols-1 narrow:gap-3.5")
              .children(ScratchBackdrops.map((backdrop) => BackdropCard(h, backdrop, text)))
          )
      }
      const ready = isReady(model.coverage)
      return h.main.children(
        PadLayout(h, {
          header: [header],
          stage: [
            PadStage(h, {
              settings: { _tag: "Scratch", backdrop: model.backdrop, tipSize: model.tipSize },
              label: strings.board,
              onChange: ({ strokes, coverage }) => ScratchArtMessage.ChangedPad({ strokes, coverage }),
              overlay: [model.strokes === 0 && PadHint(h, strings.hint)]
            })
          ],
          side: model.finishedOpen
            ? [
                FinishedPanel(
                  h,
                  {
                    notice: model.notice,
                    canSave: features.canSave,
                    canPrint: features.canPrint,
                    again: strings.scratchAgain,
                    keep: strings.keepScratchingButton,
                    onSave: ScratchArtMessage.ClickedSaveDrawing(),
                    onPrint: ScratchArtMessage.ClickedPrintDrawing(),
                    onAgain: ScratchArtMessage.ClickedNewCard(),
                    onKeep: ScratchArtMessage.ClickedKeepScratching()
                  },
                  text
                )
              ]
            : [
                h.span
                  .class("text-muted font-display text-[0.78rem] tracking-[0.08em] uppercase tall:hidden")
                  .children(backdropName(text, model.backdrop)),
                model.revealed
                  ? h.p
                      .class("m-0 font-display text-[1.5rem] leading-tight text-balance tall:text-[1.2rem]")
                      .attr("role", "status")
                      .children(text.strings.ui.finishedTitle)
                  : Meter(h, model.coverage, text),
                !model.revealed &&
                  PadAction(h, {
                    icon: "sparkle",
                    label: strings.revealAll,
                    message: ScratchArtMessage.ClickedRevealAll(),
                    tone: "primary",
                    disabled: !ready,
                    glow: ready
                  }),
                !model.revealed &&
                  SizePicker(
                    h,
                    {
                      label: strings.tip,
                      current: model.tipSize,
                      sizes: TipSizes,
                      onPick: (px) => ScratchArtMessage.PickedTipSize({ px })
                    },
                    text
                  ),
                PadActions(h, [
                  PadAction(h, {
                    icon: "plus",
                    label: strings.newCard,
                    message: ScratchArtMessage.ClickedStartOver(),
                    iconOnly: true
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: ScratchArtMessage.ClickedDone(),
                    tone: "done",
                    wide: true,
                    disabled: model.strokes === 0
                  })
                ]),
                model.notice !== null && h.p.class("m-0 text-muted").attr("role", "status").children(model.notice)
              ],
          dock: model.finishedOpen
            ? undefined
            : [
                PadDock(h, [
                  DockTool(h, {
                    label: strings.tip,
                    open: model.drawer === "tools",
                    message: ScratchArtMessage.OpenedDrawer({ drawer: "tools" }),
                    disabled: model.revealed,
                    children: [
                      h.i.class("block rounded-full bg-ink").style({
                        width: `${TipSizes.find((size) => size.px === model.tipSize)?.dot ?? 13}px`,
                        height: `${TipSizes.find((size) => size.px === model.tipSize)?.dot ?? 13}px`
                      })
                    ]
                  }),
                  DockButton(h, {
                    icon: "sparkle",
                    label: strings.revealAll,
                    message: ScratchArtMessage.ClickedRevealAll(),
                    tone: "primary",
                    disabled: !ready || model.revealed,
                    glow: ready && !model.revealed
                  }),
                  DockButton(h, {
                    icon: "plus",
                    label: strings.newCard,
                    message: ScratchArtMessage.ClickedStartOver()
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: ScratchArtMessage.ClickedDone(),
                    tone: "done",
                    grow: true,
                    disabled: model.strokes === 0
                  })
                ])
              ]
        }),
        PadDrawerSheet(
          h,
          {
            open: model.drawer !== null && !model.finishedOpen && !model.revealed,
            title: strings.tip,
            onClose: ScratchArtMessage.ClosedDrawer(),
            children: [
              SizePicker(
                h,
                {
                  key: "drawer-sizes",
                  label: strings.tip,
                  current: model.tipSize,
                  sizes: TipSizes,
                  onPick: (px) => ScratchArtMessage.PickedTipSize({ px })
                },
                text
              )
            ]
          },
          text
        ),
        StartOverDialog(
          h,
          {
            open: model.startOverOpen,
            body: strings.startOverBody,
            onOpen: ScratchArtMessage.ClickedStartOver(),
            onClose: ScratchArtMessage.RequestedCloseStartOver(),
            onConfirm: ScratchArtMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(SymmetryPadLayer))
