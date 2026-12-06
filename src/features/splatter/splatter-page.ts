import { Command, Component, Mount } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { SplatterBoard } from "../../board/splatter-board.ts"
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
import { SplatterBrushes } from "../../engine/splatter.ts"
import type { SplatterBrush } from "../../engine/splatter.ts"
import { nextSeed } from "../../engine/random.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { SplatterSettings } from "../../services/paint-toys.ts"
import type { ToyState } from "../../services/paint-toys.ts"
import { SplatterMessage, SplatterModel, Game } from "./splatter-message.ts"
import { BrushIcon } from "./components/splatter-icons.ts"

const AttachSplatterBoard = Mount.makeStream(
  "AttachSplatterBoard",
  { args: { settings: SplatterSettings } },
  (node: HTMLElement, { settings }, changes) =>
    attachToy(node, settings, changes, (options) => SplatterBoard.make(options))
)

const toMessage = (state: ToyState): SplatterMessage => SplatterMessage.ChangedToy(state)

export const SplatterPage = Html.component({
  name: "SplatterPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: SplatterModel,
  message: SplatterMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } },
  restore: (model) => ({ ...model, drawer: null, startOverOpen: false })
})
  .make({
    init: ($) =>
      $.set({
        brush: "flick",
        ink: startInk($.props.preferences.ink),
        seed: 0,
        undoable: 0,
        strokes: 0,
        startOverOpen: false,
        finishedOpen: false,
        finished: null,
        notice: null,
        drawer: null
      }).run(rollSeed(SplatterMessage.CompletedRollSeed)),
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
                    SplatterMessage.SucceededFinishToyArt({ image, droppedOldest }),
                  onFailure: () => SplatterMessage.FailedFinishToyArt()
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
              onSuccess: () => SplatterMessage.SucceededSaveToyArt(),
              onFailure: (error) => SplatterMessage.FailedSaveToyArt({ reason: error.reason })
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
      const toolLabels: Record<SplatterBrush, string> = { mist: strings.mist, flick: strings.flick, blob: strings.blob }
      const toolTiles = SplatterBrushes.map((brush) =>
        ToggleTile(h, {
          pressed: model.brush === brush,
          label: toolLabels[brush],
          message: SplatterMessage.PickedBrush({ brush }),
          children: [BrushIcon(h, brush, model.ink)]
        }).key(brush)
      )
      const hint = model.finishedOpen ? null : model.strokes === 0 ? strings.hint : null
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
                    AttachSplatterBoard({
                      settings: { _tag: "Splatter", brush: model.brush, ink: model.ink, seed: model.seed }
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
                    onSave: SplatterMessage.ClickedSaveArt(),
                    onPrint: SplatterMessage.ClickedPrintArt(),
                    onAgain: SplatterMessage.ClickedNewPaper(),
                    onKeep: SplatterMessage.ClickedKeepPainting()
                  },
                  text
                )
              ]
            : [
                TileRow(h, { label: strings.brushes, children: toolTiles }),
                CrayonPicker(h, { ink: model.ink, onPick: (ink) => SplatterMessage.PickedCrayon({ ink }) }, text),
                PadActions(h, [
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: SplatterMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.undoable === 0
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: SplatterMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: model.strokes === 0
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: SplatterMessage.ClickedDone(),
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
                    message: SplatterMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: toolLabels[model.brush],
                    open: model.drawer === "tools",
                    message: SplatterMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [BrushIcon(h, model.brush, model.ink)]
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: SplatterMessage.ClickedUndo(),
                    disabled: model.undoable === 0
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: SplatterMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: SplatterMessage.ClickedDone(),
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
            onClose: SplatterMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [DrawerRow(h, { label: strings.brushes, children: toolTiles })]
                : [DrawerSwatches(h, { ink: model.ink, onPick: (ink) => SplatterMessage.PickedCrayon({ ink }) }, text)]
          },
          text
        ),
        StartOverDialog(
          h,
          {
            open: model.startOverOpen,
            body: strings.startOverBody,
            onOpen: SplatterMessage.ClickedStartOver(),
            onClose: SplatterMessage.RequestedCloseStartOver(),
            onConfirm: SplatterMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(PaintToyLayer))
