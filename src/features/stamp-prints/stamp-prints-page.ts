import { Command, Component, Mount } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { StampBoard } from "../../board/stamp-board.ts"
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
import { StampShapes } from "../../engine/stamp-prints.ts"
import type { StampShape } from "../../engine/stamp-prints.ts"
import { nextSeed } from "../../engine/random.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { StampSettings } from "../../services/paint-toys.ts"
import type { ToyState } from "../../services/paint-toys.ts"
import { StampPrintsMessage, StampPrintsModel, Game } from "./stamp-prints-message.ts"
import { StampIcon } from "./components/stamp-icons.ts"

const AttachStampBoard = Mount.makeStream(
  "AttachStampBoard",
  { args: { settings: StampSettings } },
  (node: HTMLElement, { settings }, changes) =>
    attachToy(node, settings, changes, (options) => StampBoard.make(options))
)

const toMessage = (state: ToyState): StampPrintsMessage => StampPrintsMessage.ChangedToy(state)

export const StampPrintsPage = Html.component({
  name: "StampPrintsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: StampPrintsModel,
  message: StampPrintsMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } },
  restore: (model) => ({ ...model, drawer: null, startOverOpen: false })
})
  .make({
    init: ($) =>
      $.set({
        shape: "leaf",
        ink: startInk($.props.preferences.ink),
        seed: 0,
        dips: 0,
        dippedAt: 0,
        undoable: 0,
        strokes: 0,
        startOverOpen: false,
        finishedOpen: false,
        finished: null,
        notice: null,
        drawer: null
      }).run(rollSeed(StampPrintsMessage.CompletedRollSeed)),
    update: {
      CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
      OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
      ClosedDrawer: ($) => $.evolve({ drawer: null }),
      PickedShape: ($, { shape }) => $.evolve({ shape, drawer: null }).run(...cueIf($.props.preferences.sound, "blip")),
      PickedCrayon: ($, { ink }) =>
        $.evolve({ ink, drawer: null, dips: (dips) => dips + 1, dippedAt: $.model.strokes }),
      ClickedDip: ($) =>
        $.evolve({ dips: (dips) => dips + 1, dippedAt: $.model.strokes }).run(
          ...cueIf($.props.preferences.sound, "blip")
        ),
      ChangedToy: ($, { undoable, strokes }) =>
        $.evolve({ undoable, strokes, notice: strokes > $.model.strokes ? null : $.model.notice }).run(
          ...cueIf($.props.preferences.sound && strokes > $.model.strokes, "pop")
        ),
      ClickedUndo: ($) => $.run(UndoToy.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) =>
        $.evolve({ startOverOpen: false, finishedOpen: false, notice: null, dippedAt: 0 }).run(ClearToy.make()),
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
                    StampPrintsMessage.SucceededFinishToyArt({ image, droppedOldest }),
                  onFailure: () => StampPrintsMessage.FailedFinishToyArt()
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
              onSuccess: () => StampPrintsMessage.SucceededSaveToyArt(),
              onFailure: (error) => StampPrintsMessage.FailedSaveToyArt({ reason: error.reason })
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
          dippedAt: 0,
          seed: nextSeed($.model.seed)
        }).run(ClearToy.make()),
      ClickedKeepPainting: ($) => $.evolve({ finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[Game]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const toolLabels: Record<StampShape, string> = {
        leaf: strings.leaf,
        apple: strings.apple,
        lemon: strings.lemon,
        star: strings.star,
        heart: strings.heart,
        circle: strings.circle
      }
      const toolTiles = StampShapes.map((shape) =>
        ToggleTile(h, {
          pressed: model.shape === shape,
          label: toolLabels[shape],
          message: StampPrintsMessage.PickedShape({ shape }),
          children: [StampIcon(h, shape, model.ink)]
        }).key(shape)
      )
      const hint = model.finishedOpen
        ? null
        : model.strokes === 0
          ? strings.hint
          : model.strokes - model.dippedAt >= 4
            ? strings.dipHint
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
                    AttachStampBoard({
                      settings: {
                        _tag: "Stamp",
                        shape: model.shape,
                        ink: model.ink,
                        dips: model.dips,
                        seed: model.seed
                      }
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
                    onSave: StampPrintsMessage.ClickedSaveArt(),
                    onPrint: StampPrintsMessage.ClickedPrintArt(),
                    onAgain: StampPrintsMessage.ClickedNewPaper(),
                    onKeep: StampPrintsMessage.ClickedKeepPainting()
                  },
                  text
                )
              ]
            : [
                TileRow(h, { label: strings.stamps, children: toolTiles }),
                CrayonPicker(h, { ink: model.ink, onPick: (ink) => StampPrintsMessage.PickedCrayon({ ink }) }, text),
                PadActions(h, [
                  PadAction(h, {
                    icon: "drop",
                    label: strings.dip,
                    message: StampPrintsMessage.ClickedDip(),
                    iconOnly: true
                  }),
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: StampPrintsMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.undoable === 0
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: StampPrintsMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: model.strokes === 0
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: StampPrintsMessage.ClickedDone(),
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
                    message: StampPrintsMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: toolLabels[model.shape],
                    open: model.drawer === "tools",
                    message: StampPrintsMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [StampIcon(h, model.shape, model.ink)]
                  }),
                  DockButton(h, {
                    icon: "drop",
                    label: strings.dip,
                    message: StampPrintsMessage.ClickedDip()
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: StampPrintsMessage.ClickedUndo(),
                    disabled: model.undoable === 0
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: StampPrintsMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: StampPrintsMessage.ClickedDone(),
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
            title: model.drawer === "tools" ? strings.stamps : text.strings.ui.crayons,
            onClose: StampPrintsMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [DrawerRow(h, { label: strings.stamps, children: toolTiles })]
                : [
                    DrawerSwatches(
                      h,
                      { ink: model.ink, onPick: (ink) => StampPrintsMessage.PickedCrayon({ ink }) },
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
            onOpen: StampPrintsMessage.ClickedStartOver(),
            onClose: StampPrintsMessage.RequestedCloseStartOver(),
            onConfirm: StampPrintsMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(PaintToyLayer))
