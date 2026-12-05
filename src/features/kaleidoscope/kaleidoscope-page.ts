import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { cueIf } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import {
  ClearPad,
  FinishPadDrawing,
  SavePadDrawing,
  SymmetryPadLayer,
  UndoPadStroke
} from "../../commands/symmetry-pad.ts"
import { GameHeader } from "../../components/game-header.ts"
import { RainbowSwatch } from "../../constants/symmetry-drawing.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { Preferences } from "../../domain/preferences.ts"
import { sliceAngles, SliceCounts } from "../../engine/symmetry-drawing.ts"
import type { SliceCount } from "../../engine/symmetry-drawing.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import {
  CrayonPicker,
  DockButton,
  DockSwatch,
  DockTool,
  DrawerRow,
  DrawerSwatches,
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
  padSwatch,
  SizePicker,
  SliceGuides,
  startBrushSize,
  startInk,
  StartOverDialog,
  TileRow,
  ToggleTile
} from "../../components/game-kit/pad-kit.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { HexColor } from "../../domain/coloring.ts"

const Slices = Schema.Literals(SliceCounts)

export const KaleidoscopeMessage = UiSchema.TaggedEnum({
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedSlices: { slices: Slices },
  ToggledRainbow: {},
  PickedCrayon: { ink: HexColor },
  PickedBrushSize: { px: Schema.Number },
  ChangedPad: { undoable: Schema.Number, strokes: Schema.Number },
  ClickedUndo: {},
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
  ClickedDrawAgain: {},
  ClickedKeepDrawing: {}
})
type KaleidoscopeMessage = typeof KaleidoscopeMessage.Type

const SliceIcon = (h: Html.H<KaleidoscopeMessage>, slices: number) =>
  h.svg
    .class("size-9")
    .attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })
    .children(
      h.circle.attrs({ cx: "18", cy: "18", r: "15", stroke: "currentColor", "stroke-width": "2.5" }),
      sliceAngles(slices).map((angle) =>
        h.line.key(String(angle)).attrs({
          x1: "18",
          y1: "18",
          x2: String(18 + Math.cos(angle - Math.PI / 2) * 15),
          y2: String(18 + Math.sin(angle - Math.PI / 2) * 15),
          stroke: "currentColor",
          "stroke-width": "2"
        })
      )
    )

const pictureId = "kaleidoscope"

export const KaleidoscopePage = Html.component({
  name: "KaleidoscopePage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    slices: Slices,
    rainbow: Schema.Boolean,
    ink: HexColor,
    brushSize: Schema.Number,
    undoable: Schema.Number,
    strokes: Schema.Number,
    startOverOpen: Schema.Boolean,
    finishedOpen: Schema.Boolean,
    finished: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    drawer: PadDrawer
  }),
  message: KaleidoscopeMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: ($) => ({
      slices: 6,
      rainbow: false,
      ink: startInk($.props.preferences.ink),
      brushSize: startBrushSize($.props.preferences.brushSize),
      undoable: 0,
      strokes: 0,
      startOverOpen: false,
      finishedOpen: false,
      finished: null,
      notice: null,
      drawer: null
    }),
    update: {
      OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
      ClosedDrawer: ($) => $.evolve({ drawer: null }),
      PickedSlices: ($, { slices }) => {
        const step = $.evolve({ slices, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      ToggledRainbow: ($) => {
        const step = $.evolve({ rainbow: (rainbow) => !rainbow, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      PickedCrayon: ($, { ink }) => $.evolve({ ink, rainbow: false, drawer: null }),
      PickedBrushSize: ($, { px }) => $.evolve({ brushSize: px, drawer: null }),
      ChangedPad: ($, { undoable, strokes }) => $.evolve({ undoable, strokes }),
      ClickedUndo: ($) => $.run(UndoPadStroke.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) => $.evolve({ startOverOpen: false }).run(ClearPad.make()),
      ClickedDone: ($) =>
        $.run(
          FinishPadDrawing.make({
            pictureId: appPictureId(pictureId),
            name: textFor($.props.preferences.language).strings.apps[pictureId].name
          }).pipe(
            Command.match({
              onSuccess: ({ image, droppedOldest }) =>
                KaleidoscopeMessage.SucceededFinishPadDrawing({ image, droppedOldest }),
              onFailure: () => KaleidoscopeMessage.FailedFinishPadDrawing()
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
              onSuccess: () => KaleidoscopeMessage.SucceededSavePadDrawing(),
              onFailure: (error) => KaleidoscopeMessage.FailedSavePadDrawing({ reason: error.reason })
            })
          )
        ),
      SucceededSavePadDrawing: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSavePadDrawing: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintDrawing: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedDrawAgain: ($) => $.evolve({ finishedOpen: false, notice: null }).run(ClearPad.make()),
      ClickedKeepDrawing: ($) => $.evolve({ finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const sliceLabels: Record<SliceCount, string> = {
        4: strings.fourSlices,
        6: strings.sixSlices,
        8: strings.eightSlices
      }
      return h.main.children(
        PadLayout(h, {
          aspect: 1,
          header: [
            GameHeader(h, {
              text,
              title: text.strings.apps[pictureId].name,
              speak: { text: text.strings.games[pictureId].intro, preferences: h.props.preferences }
            })
          ],
          stage: [
            PadStage(h, {
              settings: {
                _tag: "Kaleidoscope",
                slices: model.slices,
                ink: model.ink,
                rainbow: model.rainbow,
                brushSize: model.brushSize
              },
              label: strings.board,
              onChange: ({ undoable, strokes }) => KaleidoscopeMessage.ChangedPad({ undoable, strokes }),
              overlay: [SliceGuides(h, model.slices), model.strokes === 0 && PadHint(h, strings.hint)]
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
                    again: strings.drawAgain,
                    keep: strings.keepDrawing,
                    onSave: KaleidoscopeMessage.ClickedSaveDrawing(),
                    onPrint: KaleidoscopeMessage.ClickedPrintDrawing(),
                    onAgain: KaleidoscopeMessage.ClickedDrawAgain(),
                    onKeep: KaleidoscopeMessage.ClickedKeepDrawing()
                  },
                  text
                )
              ]
            : [
                TileRow(h, {
                  label: strings.slices,
                  children: SliceCounts.map((slices) =>
                    ToggleTile(h, {
                      pressed: model.slices === slices,
                      label: sliceLabels[slices],
                      message: KaleidoscopeMessage.PickedSlices({ slices }),
                      children: [SliceIcon(h, slices)]
                    }).key(String(slices))
                  )
                }),
                CrayonPicker(
                  h,
                  {
                    ink: model.rainbow ? null : model.ink,
                    onPick: (ink) => KaleidoscopeMessage.PickedCrayon({ ink }),
                    extra: h.button
                      .class(
                        padSwatch,
                        "grid place-items-center col-span-full w-full aspect-auto font-display text-[1.05rem] text-ink tall:col-span-1 tall:w-12 tall:aspect-square",
                        model.rainbow && "z-1 scale-104 shadow-picked"
                      )
                      .style({ background: RainbowSwatch })
                      .attrs({
                        type: "button",
                        "aria-pressed": String(model.rainbow),
                        "aria-label": strings.rainbow,
                        title: strings.rainbow
                      })
                      .on("click", KaleidoscopeMessage.ToggledRainbow())
                      .children(
                        h.span
                          .class("px-3 rounded-full bg-white/85 tall:sr-only")
                          .attr("aria-hidden", "true")
                          .children(strings.rainbow)
                      )
                  },
                  text
                ),
                SizePicker(
                  h,
                  {
                    label: text.strings.ui.brush,
                    current: model.brushSize,
                    onPick: (px) => KaleidoscopeMessage.PickedBrushSize({ px })
                  },
                  text
                ),
                PadActions(h, [
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: KaleidoscopeMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.undoable === 0
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: KaleidoscopeMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: model.strokes === 0
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: KaleidoscopeMessage.ClickedDone(),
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
                  DockSwatch(h, {
                    ink: model.rainbow ? RainbowSwatch : model.ink,
                    label: text.strings.ui.changeColor,
                    open: model.drawer === "colors",
                    message: KaleidoscopeMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: sliceLabels[model.slices],
                    open: model.drawer === "tools",
                    message: KaleidoscopeMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [SliceIcon(h, model.slices)]
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: KaleidoscopeMessage.ClickedUndo(),
                    disabled: model.undoable === 0
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: KaleidoscopeMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: KaleidoscopeMessage.ClickedDone(),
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
            open: model.drawer !== null && !model.finishedOpen,
            title: model.drawer === "tools" ? text.strings.ui.changeTool : text.strings.ui.crayons,
            onClose: KaleidoscopeMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [
                    DrawerRow(h, {
                      label: strings.slices,
                      children: SliceCounts.map((slices) =>
                        ToggleTile(h, {
                          pressed: model.slices === slices,
                          label: sliceLabels[slices],
                          message: KaleidoscopeMessage.PickedSlices({ slices }),
                          children: [SliceIcon(h, slices)]
                        }).key(String(slices))
                      )
                    }),
                    SizePicker(
                      h,
                      {
                        key: "drawer-sizes",
                        label: text.strings.ui.brush,
                        current: model.brushSize,
                        onPick: (px) => KaleidoscopeMessage.PickedBrushSize({ px })
                      },
                      text
                    )
                  ]
                : [
                    DrawerSwatches(
                      h,
                      {
                        ink: model.rainbow ? null : model.ink,
                        onPick: (ink) => KaleidoscopeMessage.PickedCrayon({ ink }),
                        extra: h.button
                          .class(padSwatch, model.rainbow && "z-1 scale-108 shadow-picked")
                          .style({ background: RainbowSwatch })
                          .attrs({
                            type: "button",
                            "aria-pressed": String(model.rainbow),
                            "aria-label": strings.rainbow,
                            title: strings.rainbow
                          })
                          .on("click", KaleidoscopeMessage.ToggledRainbow())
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
            onOpen: KaleidoscopeMessage.ClickedStartOver(),
            onClose: KaleidoscopeMessage.RequestedCloseStartOver(),
            onConfirm: KaleidoscopeMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(SymmetryPadLayer))
