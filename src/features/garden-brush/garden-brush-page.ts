import { Command, Component, Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import type { View } from "@effect/ui"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { cueIf } from "../../commands/play-cue.ts"
import { attachToy, ClearToy, FinishToyArt, PaintToyLayer, SaveToyArt, UndoToy } from "../../commands/paint-toys.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { GameHeader } from "../../components/game-header.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { Preferences } from "../../domain/preferences.ts"
import { FlowerShapes, GardenTools } from "../../engine/garden-brush.ts"
import type { FlowerShape, GardenTool } from "../../engine/garden-brush.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { GardenSettings } from "../../services/paint-toys.ts"
import type { ToyState } from "../../services/paint-toys.ts"
import { ui } from "../../styles/ui.ts"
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
  panelLabel,
  StartOverDialog,
  startInk
} from "../../components/game-kit/pad-kit.ts"
import { FlowerIcon, ToolIcon } from "./components/garden-icons.ts"
import { ToyHint, ToyNotice, ToyStage, toySurface } from "../../components/game-kit/toy-stage.ts"
import { GardenBoard } from "../../board/garden-board.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { HexColor } from "../../domain/coloring.ts"

const Tool = Schema.Literals(GardenTools)
const Shape = Schema.Literals(FlowerShapes)

const GardenBrushMessage = UiSchema.TaggedEnum({
  PickedTool: { tool: Tool },
  PickedShape: { shape: Shape },
  PickedCrayon: { ink: HexColor },
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  ChangedToy: { undoable: Schema.Number, strokes: Schema.Number },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedDone: {},
  SucceededFinishToyArt: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishToyArt: {},
  ClickedSaveArt: {},
  SucceededSaveToyArt: {},
  FailedSaveToyArt: { reason: SaveFailureReason },
  ClickedPrintArt: {},
  ClickedNewGarden: {},
  ClickedKeepGrowing: {}
})
type GardenBrushMessage = typeof GardenBrushMessage.Type

const pictureId = "garden-brush"

const AttachGarden = Mount.makeStream(
  "AttachGarden",
  { args: { settings: GardenSettings } },
  (node: HTMLElement, { settings }, changes) =>
    attachToy(node, settings, changes, (options) => GardenBoard.make(options))
)

const toMessage = (state: ToyState): GardenBrushMessage =>
  GardenBrushMessage.ChangedToy({ undoable: state.undoable, strokes: state.strokes })

const GardenTile = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly pressed: boolean; readonly label: string; readonly message: M; readonly children: C }
) =>
  h.button
    .class(
      "grid place-items-center flex-none size-12 p-0.5 border-3 border-ink rounded-2xl shadow-hard-3",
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

const GardenRow = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly label: string; readonly children: C }
) =>
  h.div
    .class("flex flex-wrap items-center gap-2 tall:flex-nowrap tall:justify-between tall:gap-1.5 tall:px-1")
    .attr("role", "group")
    .attr("aria-label", options.label)
    .children(h.span.class(panelLabel, "tall:hidden").children(options.label), options.children)

export const GardenBrushPage = Html.component({
  name: "GardenBrushPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    tool: Tool,
    shape: Shape,
    ink: HexColor,
    hint: Schema.Boolean,
    undoable: Schema.Number,
    strokes: Schema.Number,
    startOverOpen: Schema.Boolean,
    finishedOpen: Schema.Boolean,
    finished: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    drawer: PadDrawer
  }),
  message: GardenBrushMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: ($) => ({
      tool: "seeds",
      shape: "daisy",
      ink: startInk($.props.preferences.ink),
      hint: true,
      undoable: 0,
      strokes: 0,
      startOverOpen: false,
      finishedOpen: false,
      finished: null,
      notice: null,
      drawer: null
    }),
    update: {
      PickedTool: ($, { tool }) => {
        const step = $.evolve({ tool, hint: true, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedShape: ($, { shape }) => {
        const step = $.evolve({ shape, tool: "flower", hint: $.model.tool !== "flower", drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedCrayon: ($, { ink }) => $.evolve({ ink, drawer: null }),
      OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
      ClosedDrawer: ($) => $.evolve({ drawer: null }),
      ChangedToy: ($, { undoable, strokes }) => {
        const planted = strokes > $.model.strokes
        const step = $.evolve({
          undoable,
          strokes,
          hint: planted ? false : $.model.hint,
          notice: planted ? null : $.model.notice
        })
        return step.run(...cueIf($.props.preferences.sound && planted, "pop"))
      },
      ClickedUndo: ($) => $.run(UndoToy.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) =>
        $.evolve({ startOverOpen: false, finishedOpen: false, notice: null, hint: true }).run(ClearToy.make()),
      ClickedDone: ($) =>
        $.model.strokes === 0
          ? $.model
          : $.run(
              FinishToyArt.make({
                pictureId: appPictureId(pictureId),
                name: textFor($.props.preferences.language).strings.apps[pictureId].name
              }).pipe(
                Command.match({
                  onSuccess: ({ image, droppedOldest }) =>
                    GardenBrushMessage.SucceededFinishToyArt({ image, droppedOldest }),
                  onFailure: () => GardenBrushMessage.FailedFinishToyArt()
                })
              )
            ),
      SucceededFinishToyArt: ($, { image, droppedOldest }) => {
        const step = $.evolve({
          finished: image,
          finishedOpen: true,
          notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
        }).run(Celebrate.make())
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      },
      FailedFinishToyArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedSaveArt: ($) =>
        $.run(
          SaveToyArt.make({ name: textFor($.props.preferences.language).strings.apps[pictureId].name }).pipe(
            Command.match({
              onSuccess: () => GardenBrushMessage.SucceededSaveToyArt(),
              onFailure: (error) => GardenBrushMessage.FailedSaveToyArt({ reason: error.reason })
            })
          )
        ),
      SucceededSaveToyArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveToyArt: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintArt: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedNewGarden: ($) =>
        $.evolve({ finishedOpen: false, finished: null, notice: null, hint: true }).run(ClearToy.make()),
      ClickedKeepGrowing: ($) => $.evolve({ finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const toolLabels: Record<GardenTool, string> = {
        seeds: strings.seeds,
        vine: strings.vine,
        grass: strings.grass,
        flower: strings.flower,
        rain: strings.rain,
        sunshine: strings.sunshine
      }
      const toolHints: Record<GardenTool, string> = {
        seeds: strings.seedsHint,
        vine: strings.vineHint,
        grass: strings.grassHint,
        flower: strings.flowerHint,
        rain: strings.rainHint,
        sunshine: strings.sunshineHint
      }
      const shapeLabels: Record<FlowerShape, string> = {
        daisy: strings.daisy,
        tulip: strings.tulip,
        rose: strings.rose,
        star: strings.star,
        poppy: strings.poppy
      }
      const toolTiles = () =>
        GardenTools.map((tool) =>
          GardenTile(h, {
            pressed: model.tool === tool,
            label: toolLabels[tool],
            message: GardenBrushMessage.PickedTool({ tool }),
            children: [ToolIcon(h, tool, model.ink)]
          }).key(tool)
        )
      const shapeTiles = () =>
        FlowerShapes.map((shape) =>
          GardenTile(h, {
            pressed: model.tool === "flower" && model.shape === shape,
            label: shapeLabels[shape],
            message: GardenBrushMessage.PickedShape({ shape }),
            children: [FlowerIcon(h, shape, model.ink)]
          }).key(shape)
        )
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
            ToyStage(h, {
              surface: [
                h.div
                  .class(toySurface)
                  .attrs({ role: "img", "aria-label": strings.board })
                  .onMount(
                    AttachGarden({
                      settings: { _tag: "Garden", tool: model.tool, shape: model.shape, ink: model.ink }
                    }).pipe(Mount.map(toMessage))
                  )
              ],
              overlay: [
                model.hint && !model.finishedOpen && ToyHint(h, toolHints[model.tool], "top"),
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
                    again: strings.newGarden,
                    keep: strings.keepGrowing,
                    onSave: GardenBrushMessage.ClickedSaveArt(),
                    onPrint: GardenBrushMessage.ClickedPrintArt(),
                    onAgain: GardenBrushMessage.ClickedNewGarden(),
                    onKeep: GardenBrushMessage.ClickedKeepGrowing()
                  },
                  text
                )
              ]
            : [
                GardenRow(h, { label: strings.brushes, children: toolTiles() }),
                h.div
                  .class(model.tool === "flower" ? "" : "tall:hidden")
                  .children(GardenRow(h, { label: strings.flowers, children: shapeTiles() })),
                CrayonPicker(h, { ink: model.ink, onPick: (ink) => GardenBrushMessage.PickedCrayon({ ink }) }, text),
                PadActions(h, [
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: GardenBrushMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.undoable === 0
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: GardenBrushMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: model.strokes === 0
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: GardenBrushMessage.ClickedDone(),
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
                    message: GardenBrushMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: toolLabels[model.tool],
                    open: model.drawer === "tools",
                    message: GardenBrushMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [
                      model.tool === "flower"
                        ? FlowerIcon(h, model.shape, model.ink)
                        : ToolIcon(h, model.tool, model.ink)
                    ]
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: GardenBrushMessage.ClickedUndo(),
                    disabled: model.undoable === 0
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: GardenBrushMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: GardenBrushMessage.ClickedDone(),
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
            onClose: GardenBrushMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [
                    DrawerRow(h, { label: strings.brushes, children: toolTiles() }),
                    DrawerRow(h, { label: strings.flowers, children: shapeTiles() })
                  ]
                : [
                    DrawerSwatches(
                      h,
                      { ink: model.ink, onPick: (ink) => GardenBrushMessage.PickedCrayon({ ink }) },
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
            onOpen: GardenBrushMessage.ClickedStartOver(),
            onClose: GardenBrushMessage.RequestedCloseStartOver(),
            onConfirm: GardenBrushMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(PaintToyLayer))
