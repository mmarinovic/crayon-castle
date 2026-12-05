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
import { PadIconDot } from "../../constants/symmetry-drawing.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { Preferences } from "../../domain/preferences.ts"
import { MirrorAxes } from "../../engine/symmetry-drawing.ts"
import type { MirrorAxis } from "../../engine/symmetry-drawing.ts"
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
  MirrorGuides,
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
  startBrushSize,
  startInk,
  StartOverDialog,
  TileRow,
  ToggleTile
} from "../../components/game-kit/pad-kit.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { HexColor } from "../../domain/coloring.ts"

const Axis = Schema.Literals(MirrorAxes)

const MirrorDrawingMessage = UiSchema.TaggedEnum({
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedAxis: { axis: Axis },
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
type MirrorDrawingMessage = typeof MirrorDrawingMessage.Type

const AxisIcon = (h: Html.H<MirrorDrawingMessage>, axis: MirrorAxis) =>
  h.svg
    .class("size-9")
    .attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })
    .children(
      h.rect.attrs({
        x: "3",
        y: "3",
        width: "30",
        height: "30",
        rx: "6",
        stroke: "currentColor",
        "stroke-width": "2.5"
      }),
      axis !== "updown" &&
        h.line.attrs({
          x1: "18",
          y1: "5",
          x2: "18",
          y2: "31",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-dasharray": "3 3"
        }),
      axis !== "sides" &&
        h.line.attrs({
          x1: "5",
          y1: "18",
          x2: "31",
          y2: "18",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-dasharray": "3 3"
        }),
      (axis === "sides"
        ? [
            [11, 18],
            [25, 18]
          ]
        : axis === "updown"
          ? [
              [18, 11],
              [18, 25]
            ]
          : [
              [11, 11],
              [25, 11],
              [11, 25],
              [25, 25]
            ]
      ).map(([cx, cy]) =>
        h.circle.key(`${cx}-${cy}`).attrs({ cx: String(cx), cy: String(cy), r: "3.5", fill: PadIconDot })
      )
    )

const pictureId = "mirror-drawing"

export const MirrorDrawingPage = Html.component({
  name: "MirrorDrawingPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    axis: Axis,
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
  message: MirrorDrawingMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: ($) => ({
      axis: "sides",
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
      PickedAxis: ($, { axis }) => {
        const step = $.evolve({ axis, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedCrayon: ($, { ink }) => $.evolve({ ink, drawer: null }),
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
                MirrorDrawingMessage.SucceededFinishPadDrawing({ image, droppedOldest }),
              onFailure: () => MirrorDrawingMessage.FailedFinishPadDrawing()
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
              onSuccess: () => MirrorDrawingMessage.SucceededSavePadDrawing(),
              onFailure: (error) => MirrorDrawingMessage.FailedSavePadDrawing({ reason: error.reason })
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
      const axisLabels: Record<MirrorAxis, string> = {
        sides: strings.sides,
        updown: strings.updown,
        four: strings.four
      }
      return h.main.children(
        PadLayout(h, {
          header: [
            GameHeader(h, {
              text,
              title: text.strings.apps[pictureId].name,
              speak: { text: text.strings.games[pictureId].intro, preferences: h.props.preferences }
            })
          ],
          stage: [
            PadStage(h, {
              settings: { _tag: "Mirror", axis: model.axis, ink: model.ink, brushSize: model.brushSize },
              label: strings.board,
              onChange: ({ undoable, strokes }) => MirrorDrawingMessage.ChangedPad({ undoable, strokes }),
              overlay: [MirrorGuides(h, model.axis), model.strokes === 0 && PadHint(h, strings.hint)]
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
                    onSave: MirrorDrawingMessage.ClickedSaveDrawing(),
                    onPrint: MirrorDrawingMessage.ClickedPrintDrawing(),
                    onAgain: MirrorDrawingMessage.ClickedDrawAgain(),
                    onKeep: MirrorDrawingMessage.ClickedKeepDrawing()
                  },
                  text
                )
              ]
            : [
                TileRow(h, {
                  label: strings.mirror,
                  children: MirrorAxes.map((axis) =>
                    ToggleTile(h, {
                      pressed: model.axis === axis,
                      label: axisLabels[axis],
                      message: MirrorDrawingMessage.PickedAxis({ axis }),
                      children: [AxisIcon(h, axis)]
                    }).key(axis)
                  )
                }),
                CrayonPicker(h, { ink: model.ink, onPick: (ink) => MirrorDrawingMessage.PickedCrayon({ ink }) }, text),
                SizePicker(
                  h,
                  {
                    label: text.strings.ui.brush,
                    current: model.brushSize,
                    onPick: (px) => MirrorDrawingMessage.PickedBrushSize({ px })
                  },
                  text
                ),
                PadActions(h, [
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: MirrorDrawingMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.undoable === 0
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: MirrorDrawingMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: model.strokes === 0
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: MirrorDrawingMessage.ClickedDone(),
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
                    ink: model.ink,
                    label: text.strings.ui.changeColor,
                    open: model.drawer === "colors",
                    message: MirrorDrawingMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: axisLabels[model.axis],
                    open: model.drawer === "tools",
                    message: MirrorDrawingMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [AxisIcon(h, model.axis)]
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: MirrorDrawingMessage.ClickedUndo(),
                    disabled: model.undoable === 0
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: MirrorDrawingMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: MirrorDrawingMessage.ClickedDone(),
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
            onClose: MirrorDrawingMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [
                    DrawerRow(h, {
                      label: strings.mirror,
                      children: MirrorAxes.map((axis) =>
                        ToggleTile(h, {
                          pressed: model.axis === axis,
                          label: axisLabels[axis],
                          message: MirrorDrawingMessage.PickedAxis({ axis }),
                          children: [AxisIcon(h, axis)]
                        }).key(axis)
                      )
                    }),
                    SizePicker(
                      h,
                      {
                        key: "drawer-sizes",
                        label: text.strings.ui.brush,
                        current: model.brushSize,
                        onPick: (px) => MirrorDrawingMessage.PickedBrushSize({ px })
                      },
                      text
                    )
                  ]
                : [
                    DrawerSwatches(
                      h,
                      { ink: model.ink, onPick: (ink) => MirrorDrawingMessage.PickedCrayon({ ink }) },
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
            onOpen: MirrorDrawingMessage.ClickedStartOver(),
            onClose: MirrorDrawingMessage.RequestedCloseStartOver(),
            onConfirm: MirrorDrawingMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(SymmetryPadLayer))
