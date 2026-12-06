import { Command, Component, Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { SquareStage } from "../../board/fit-stage.ts"
import { cueIf } from "../../commands/play-cue.ts"
import { attachToy, ClearToy, FinishToyArt, PaintToyLayer, SaveToyArt, UndoToy } from "../../commands/paint-toys.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { GameHeader } from "../../components/game-header.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { Preferences } from "../../domain/preferences.ts"
import { CardShapes, SpinSpeeds } from "../../engine/spin-art.ts"
import type { CardShape, SpinSpeed } from "../../engine/spin-art.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { SpinDrops, SpinSettings } from "../../services/paint-toys.ts"
import type { SpinDrop, ToyState } from "../../services/paint-toys.ts"
import { ToyHint, ToyNotice, ToyStage, toySurface } from "../../components/game-kit/toy-stage.ts"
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
  PadLayout,
  startInk,
  StartOverDialog,
  TileRow,
  ToggleTile
} from "../../components/game-kit/pad-kit.ts"
import { DropIcon, ShapeIcon, SpeedIcon } from "./components/spin-icons.ts"
import { SpinBoard } from "../../board/spin-board.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { HexColor } from "../../domain/coloring.ts"

const Speed = Schema.Literals(SpinSpeeds)
const Shape = Schema.Literals(CardShapes)
const Drop = Schema.Literals(SpinDrops)

const SpinArtMessage = UiSchema.TaggedEnum({
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedSpeed: { speed: Speed },
  PickedShape: { shape: Shape },
  PickedDrop: { drop: Drop },
  PickedCrayon: { ink: HexColor },
  ChangedToy: { undoable: Schema.Number, strokes: Schema.Number, ready: Schema.Boolean },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedLook: {},
  SucceededFinishToyArt: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishToyArt: {},
  ClickedSaveArt: {},
  SucceededSaveToyArt: {},
  FailedSaveToyArt: { reason: SaveFailureReason },
  ClickedPrintArt: {},
  ClickedNewCard: {},
  ClickedKeepSpinning: {}
})
type SpinArtMessage = typeof SpinArtMessage.Type

const pictureId = "spin-art"

const AttachSpinCard = Mount.makeStream(
  "AttachSpinCard",
  { args: { settings: SpinSettings } },
  (node: HTMLElement, { settings }, changes) =>
    attachToy(node, settings, changes, (options) => SpinBoard.make(options), SquareStage)
)

const toMessage = (state: ToyState): SpinArtMessage => SpinArtMessage.ChangedToy(state)

export const SpinArtPage = Html.component({
  name: "SpinArtPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    speed: Speed,
    shape: Shape,
    drop: Drop,
    ink: HexColor,
    revealed: Schema.Boolean,
    undoable: Schema.Number,
    strokes: Schema.Number,
    finishing: Schema.Boolean,
    startOverOpen: Schema.Boolean,
    finishedOpen: Schema.Boolean,
    finished: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    drawer: PadDrawer
  }),
  message: SpinArtMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: ($) => ({
      speed: "slow",
      shape: "circle",
      drop: "drip",
      ink: startInk($.props.preferences.ink),
      revealed: false,
      undoable: 0,
      strokes: 0,
      finishing: false,
      startOverOpen: false,
      finishedOpen: false,
      finished: null,
      notice: null,
      drawer: null
    }),
    update: {
      OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
      ClosedDrawer: ($) => $.evolve({ drawer: null }),
      PickedSpeed: ($, { speed }) => {
        const step = $.evolve({ speed, revealed: false, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedShape: ($, { shape }) => {
        const step = $.evolve({ shape, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedDrop: ($, { drop }) => {
        const step = $.evolve({ drop, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedCrayon: ($, { ink }) => $.evolve({ ink, drawer: null }),
      ChangedToy: ($, { undoable, strokes, ready }) => {
        const step = $.evolve({ undoable, strokes, notice: strokes > $.model.strokes ? null : $.model.notice })
        const sounded = step.run(...cueIf($.props.preferences.sound && strokes > $.model.strokes, "pop"))
        return ready && $.model.finishing
          ? sounded.evolve({ finishing: false }).run(
              FinishToyArt.make({
                pictureId: appPictureId(pictureId),
                name: textFor($.props.preferences.language).strings.apps[pictureId].name
              }).pipe(
                Command.match({
                  onSuccess: ({ image, droppedOldest }) =>
                    SpinArtMessage.SucceededFinishToyArt({ image, droppedOldest }),
                  onFailure: () => SpinArtMessage.FailedFinishToyArt()
                })
              )
            )
          : sounded
      },
      ClickedUndo: ($) => $.run(UndoToy.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) =>
        $.evolve({ startOverOpen: false, revealed: false, finishedOpen: false, notice: null }).run(ClearToy.make()),
      ClickedLook: ($) => {
        if ($.model.strokes === 0 || $.model.revealed) {
          return $.model
        }
        const step = $.evolve({ revealed: true, finishing: true, notice: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      SucceededFinishToyArt: ($, { image, droppedOldest }) => {
        const step = $.evolve({
          finished: image,
          finishedOpen: true,
          notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
        }).run(Celebrate.make())
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      },
      FailedFinishToyArt: ($) =>
        $.evolve({ finishedOpen: true, notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedSaveArt: ($) =>
        $.run(
          SaveToyArt.make({ name: textFor($.props.preferences.language).strings.apps[pictureId].name }).pipe(
            Command.match({
              onSuccess: () => SpinArtMessage.SucceededSaveToyArt(),
              onFailure: (error) => SpinArtMessage.FailedSaveToyArt({ reason: error.reason })
            })
          )
        ),
      SucceededSaveToyArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveToyArt: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintArt: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedNewCard: ($) =>
        $.evolve({ revealed: false, finishedOpen: false, finished: null, notice: null }).run(ClearToy.make()),
      ClickedKeepSpinning: ($) => $.evolve({ revealed: false, finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const speedLabels: Record<SpinSpeed, string> = { stop: strings.stop, slow: strings.slow, fast: strings.fast }
      const shapeLabels: Record<CardShape, string> = {
        circle: strings.circle,
        square: strings.square,
        star: strings.star,
        heart: strings.heart
      }
      const dropLabels: Record<SpinDrop, string> = { drip: strings.drip, splat: strings.splat }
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
            ToyStage(h, {
              surface: [
                h.div
                  .class(toySurface, model.revealed ? "cursor-default" : "")
                  .attrs({ role: "img", "aria-label": strings.board })
                  .onMount(
                    AttachSpinCard({
                      settings: {
                        _tag: "Spin",
                        speed: model.speed,
                        shape: model.shape,
                        drop: model.drop,
                        ink: model.ink,
                        revealed: model.revealed
                      }
                    }).pipe(Mount.map(toMessage))
                  )
              ],
              overlay: [
                model.strokes === 0 && !model.revealed && ToyHint(h, strings.hint),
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
                    again: strings.newCard,
                    keep: strings.keepSpinning,
                    onSave: SpinArtMessage.ClickedSaveArt(),
                    onPrint: SpinArtMessage.ClickedPrintArt(),
                    onAgain: SpinArtMessage.ClickedNewCard(),
                    onKeep: SpinArtMessage.ClickedKeepSpinning()
                  },
                  text
                )
              ]
            : [
                h.div.class("flex flex-wrap gap-x-5 gap-y-3 tall:flex-nowrap tall:gap-x-3").children(
                  h.div.class("w-[188px] flex-none tall:w-auto").children(
                    TileRow(h, {
                      label: strings.speed,
                      children: SpinSpeeds.map((speed) =>
                        ToggleTile(h, {
                          pressed: model.speed === speed,
                          label: speedLabels[speed],
                          message: SpinArtMessage.PickedSpeed({ speed }),
                          children: [SpeedIcon(h, speed)]
                        }).key(speed)
                      )
                    })
                  ),
                  h.div.class("w-[122px] flex-none tall:w-auto").children(
                    TileRow(h, {
                      label: strings.paint,
                      children: SpinDrops.map((drop) =>
                        ToggleTile(h, {
                          pressed: model.drop === drop,
                          label: dropLabels[drop],
                          message: SpinArtMessage.PickedDrop({ drop }),
                          children: [DropIcon(h, drop, model.ink)]
                        }).key(drop)
                      )
                    })
                  )
                ),
                TileRow(h, {
                  label: strings.shape,
                  children: CardShapes.map((shape) =>
                    ToggleTile(h, {
                      pressed: model.shape === shape,
                      label: shapeLabels[shape],
                      message: SpinArtMessage.PickedShape({ shape }),
                      children: [ShapeIcon(h, shape)]
                    }).key(shape)
                  )
                }),
                CrayonPicker(h, { ink: model.ink, onPick: (ink) => SpinArtMessage.PickedCrayon({ ink }) }, text),
                PadActions(h, [
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: SpinArtMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.undoable === 0 || model.revealed
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: SpinArtMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: model.strokes === 0 || model.revealed
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: strings.look,
                    message: SpinArtMessage.ClickedLook(),
                    tone: "done",
                    wide: true,
                    disabled: model.strokes === 0 || model.revealed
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
                    message: SpinArtMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: dropLabels[model.drop],
                    open: model.drawer === "tools",
                    message: SpinArtMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [DropIcon(h, model.drop, model.ink)]
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: SpinArtMessage.ClickedUndo(),
                    disabled: model.undoable === 0 || model.revealed
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: SpinArtMessage.ClickedStartOver(),
                    disabled: model.strokes === 0 || model.revealed
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: strings.look,
                    message: SpinArtMessage.ClickedLook(),
                    tone: "done",
                    grow: true,
                    disabled: model.strokes === 0 || model.revealed
                  })
                ])
              ]
        }),
        PadDrawerSheet(
          h,
          {
            open: model.drawer !== null && !model.finishedOpen,
            title: model.drawer === "tools" ? text.strings.ui.changeTool : text.strings.ui.crayons,
            onClose: SpinArtMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [
                    DrawerRow(h, {
                      label: strings.paint,
                      children: SpinDrops.map((drop) =>
                        ToggleTile(h, {
                          pressed: model.drop === drop,
                          label: dropLabels[drop],
                          message: SpinArtMessage.PickedDrop({ drop }),
                          children: [DropIcon(h, drop, model.ink)]
                        }).key(drop)
                      )
                    }),
                    DrawerRow(h, {
                      label: strings.speed,
                      children: SpinSpeeds.map((speed) =>
                        ToggleTile(h, {
                          pressed: model.speed === speed,
                          label: speedLabels[speed],
                          message: SpinArtMessage.PickedSpeed({ speed }),
                          children: [SpeedIcon(h, speed)]
                        }).key(speed)
                      )
                    }),
                    DrawerRow(h, {
                      label: strings.shape,
                      children: CardShapes.map((shape) =>
                        ToggleTile(h, {
                          pressed: model.shape === shape,
                          label: shapeLabels[shape],
                          message: SpinArtMessage.PickedShape({ shape }),
                          children: [ShapeIcon(h, shape)]
                        }).key(shape)
                      )
                    })
                  ]
                : [DrawerSwatches(h, { ink: model.ink, onPick: (ink) => SpinArtMessage.PickedCrayon({ ink }) }, text)]
          },
          text
        ),
        StartOverDialog(
          h,
          {
            open: model.startOverOpen,
            body: strings.startOverBody,
            onOpen: SpinArtMessage.ClickedStartOver(),
            onClose: SpinArtMessage.RequestedCloseStartOver(),
            onConfirm: SpinArtMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(PaintToyLayer))
