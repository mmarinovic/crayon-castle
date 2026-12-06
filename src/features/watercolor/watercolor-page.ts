import { Command, Component, Mount } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { WatercolorBoard } from "../../board/watercolor-board.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { attachToy, ClearToy, FinishToyArt, PaintToyLayer, SaveToyArt, UndoToy } from "../../commands/paint-toys.ts"
import { cueIf } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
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
  PadDrawerSheet,
  PadLayout,
  startInk,
  StartOverDialog,
  TileRow,
  ToggleTile
} from "../../components/game-kit/pad-kit.ts"
import { ToyHint, ToyNotice, ToyStage, toySurface } from "../../components/game-kit/toy-stage.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import { WatercolorBrushes } from "../../engine/watercolor.ts"
import type { WatercolorBrush } from "../../engine/watercolor.ts"
import { nextSeed } from "../../engine/random.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { WatercolorSettings } from "../../services/paint-toys.ts"
import type { ToyState } from "../../services/paint-toys.ts"
import { WatercolorMessage, WatercolorModel, Game } from "./watercolor-message.ts"
import { BrushIcon } from "./components/watercolor-icons.ts"

const AttachWatercolorBoard = Mount.makeStream(
  "AttachWatercolorBoard",
  { args: { settings: WatercolorSettings } },
  (node: HTMLElement, { settings }, changes) =>
    attachToy(node, settings, changes, (options) => WatercolorBoard.make(options))
)

const toMessage = (state: ToyState): WatercolorMessage => WatercolorMessage.ChangedToy(state)

export const WatercolorPage = Html.component({
  name: "WatercolorPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: WatercolorModel,
  message: WatercolorMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } },
  restore: (model) => ({ ...model, drawer: null, startOverOpen: false })
})
  .make({
    init: ($) =>
      $.set({
        brush: "water",
        ink: startInk($.props.preferences.ink),
        seed: 0,
        undoable: 0,
        strokes: 0,
        startOverOpen: false,
        finishedOpen: false,
        finished: null,
        notice: null,
        drawer: null
      }).run(rollSeed(WatercolorMessage.CompletedRollSeed)),
    update: {
      CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
      OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
      ClosedDrawer: ($) => $.evolve({ drawer: null }),
      PickedBrush: ($, { brush }) => $.evolve({ brush, drawer: null }).run(...cueIf($.props.preferences.sound, "blip")),
      PickedCrayon: ($, { ink }) => $.evolve({ ink, drawer: null }),
      ChangedToy: ($, { undoable, strokes }) =>
        $.evolve({ undoable, strokes, notice: strokes > $.model.strokes ? null : $.model.notice }).run(
          ...cueIf($.props.preferences.sound && strokes > $.model.strokes, "pop")
        ),
      ClickedUndo: ($) => $.run(UndoToy.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) =>
        $.evolve({ startOverOpen: false, finishedOpen: false, notice: null }).run(ClearToy.make()),
      ClickedDone: ($) =>
        $.model.strokes === 0
          ? $.model
          : $.run(
              FinishToyArt.make({
                pictureId: appPictureId(Game),
                name: textFor($.props.preferences.language).strings.apps[Game].name
              }).pipe(
                Command.match({
                  onSuccess: ({ image, droppedOldest }) =>
                    WatercolorMessage.SucceededFinishToyArt({ image, droppedOldest }),
                  onFailure: () => WatercolorMessage.FailedFinishToyArt()
                })
              )
            ),
      SucceededFinishToyArt: ($, { image, droppedOldest }) =>
        $.evolve({
          finished: image,
          finishedOpen: true,
          drawer: null,
          notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
        }).run(Celebrate.make(), ...cueIf($.props.preferences.sound, "fanfare")),
      FailedFinishToyArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedSaveArt: ($) =>
        $.run(
          SaveToyArt.make({ name: textFor($.props.preferences.language).strings.apps[Game].name }).pipe(
            Command.match({
              onSuccess: () => WatercolorMessage.SucceededSaveToyArt(),
              onFailure: (error) => WatercolorMessage.FailedSaveToyArt({ reason: error.reason })
            })
          )
        ),
      SucceededSaveToyArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveToyArt: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintArt: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedNewPaper: ($) =>
        $.evolve({
          finishedOpen: false,
          finished: null,
          notice: null,
          seed: nextSeed($.model.seed)
        }).run(ClearToy.make()),
      ClickedKeepPainting: ($) => $.evolve({ finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[Game]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const toolLabels: Record<WatercolorBrush, string> = {
        water: strings.water,
        paint: strings.paint,
        drop: strings.drop
      }
      const toolTiles = WatercolorBrushes.map((brush) =>
        ToggleTile(h, {
          pressed: model.brush === brush,
          label: toolLabels[brush],
          message: WatercolorMessage.PickedBrush({ brush }),
          children: [BrushIcon(h, brush, model.ink)]
        }).key(brush)
      )
      const hint = model.finishedOpen
        ? null
        : model.strokes === 0
          ? strings.hint
          : model.strokes === 1 && model.brush === "water"
            ? strings.wetHint
            : null
      return h.main.children(
        PadLayout(h, {
          header: [
            GameHeader(h, {
              text,
              title: text.strings.apps[Game].name,
              speak: { text: strings.intro, preferences: h.props.preferences }
            })
          ],
          stage: [
            ToyStage(h, {
              surface: [
                h.div
                  .class(toySurface)
                  .attrs({ role: "img", "aria-label": strings.board })
                  .onMount(
                    AttachWatercolorBoard({
                      settings: { _tag: "Watercolor", brush: model.brush, ink: model.ink, seed: model.seed }
                    }).pipe(Mount.map(toMessage))
                  )
              ],
              overlay: [
                hint !== null && ToyHint(h, hint),
                model.notice !== null && !model.finishedOpen && ToyNotice(h, model.notice)
              ]
            })
          ],
          side: model.finishedOpen
            ? [
                FinishedPanel(
                  h,
                  {
                    notice: model.notice,
                    canSave: features.canSave,
                    canPrint: features.canPrint && model.finished !== null,
                    again: strings.newPaper,
                    keep: strings.keepPainting,
                    onSave: WatercolorMessage.ClickedSaveArt(),
                    onPrint: WatercolorMessage.ClickedPrintArt(),
                    onAgain: WatercolorMessage.ClickedNewPaper(),
                    onKeep: WatercolorMessage.ClickedKeepPainting()
                  },
                  text
                )
              ]
            : [
                TileRow(h, { label: strings.brushes, children: toolTiles }),
                CrayonPicker(h, { ink: model.ink, onPick: (ink) => WatercolorMessage.PickedCrayon({ ink }) }, text),
                PadActions(h, [
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: WatercolorMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.undoable === 0
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: WatercolorMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: model.strokes === 0
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: WatercolorMessage.ClickedDone(),
                    tone: "done",
                    wide: true,
                    disabled: model.strokes === 0
                  })
                ])
              ],
          dock: model.finishedOpen
            ? undefined
            : [
                PadDock(h, [
                  DockSwatch(h, {
                    ink: model.ink,
                    label: text.strings.ui.changeColor,
                    open: model.drawer === "colors",
                    message: WatercolorMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: toolLabels[model.brush],
                    open: model.drawer === "tools",
                    message: WatercolorMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [BrushIcon(h, model.brush, model.ink)]
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: WatercolorMessage.ClickedUndo(),
                    disabled: model.undoable === 0
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: WatercolorMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: WatercolorMessage.ClickedDone(),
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
            title: model.drawer === "tools" ? strings.brushes : text.strings.ui.crayons,
            onClose: WatercolorMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [DrawerRow(h, { label: strings.brushes, children: toolTiles })]
                : [
                    DrawerSwatches(
                      h,
                      { ink: model.ink, onPick: (ink) => WatercolorMessage.PickedCrayon({ ink }) },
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
            onOpen: WatercolorMessage.ClickedStartOver(),
            onClose: WatercolorMessage.RequestedCloseStartOver(),
            onConfirm: WatercolorMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(PaintToyLayer))
