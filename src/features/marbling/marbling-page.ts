import { Command, Component, Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { cueIf } from "../../commands/play-cue.ts"
import { attachToy, ClearToy, FinishToyArt, PaintToyLayer, SaveToyArt, UndoToy } from "../../commands/paint-toys.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { GameHeader } from "../../components/game-header.ts"
import { MarblingColors, MarblingPaper, MarblingSets } from "../../constants/marbling.ts"
import type { MarblingSet } from "../../constants/marbling.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { Preferences } from "../../domain/preferences.ts"
import { MarblingTools } from "../../engine/marbling.ts"
import type { MarblingTool } from "../../engine/marbling.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { MarblingSettings } from "../../services/paint-toys.ts"
import type { ToyState } from "../../services/paint-toys.ts"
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
import { MarblingBoard } from "../../board/marbling-board.ts"
import { SetSwatch, ToolIcon } from "./components/marbling-icons.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { HexColor } from "../../domain/coloring.ts"

const Tool = Schema.Literals(MarblingTools)
const ColorSet = Schema.Literals(MarblingSets)

const MarblingMessage = UiSchema.TaggedEnum({
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedTool: { tool: Tool },
  PickedColorSet: { set: ColorSet },
  PickedCrayon: { ink: HexColor },
  ChangedToy: { undoable: Schema.Number, strokes: Schema.Number, ready: Schema.Boolean },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedLayPaper: {},
  SucceededFinishToyArt: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishToyArt: {},
  ClickedSaveArt: {},
  SucceededSaveToyArt: {},
  FailedSaveToyArt: { reason: SaveFailureReason },
  ClickedPrintArt: {},
  ClickedNewWater: {},
  ClickedBackToWater: {}
})
type MarblingMessage = typeof MarblingMessage.Type

const pictureId = "marbling"

const AttachMarbling = Mount.makeStream(
  "AttachMarbling",
  { args: { settings: MarblingSettings } },
  (node: HTMLElement, { settings }, changes) =>
    attachToy(node, settings, changes, (options) => MarblingBoard.make(options))
)

const colorsFor = (set: MarblingSet, ink: string): ReadonlyArray<string> =>
  set === "crayons" ? [ink, MarblingPaper.sheet] : MarblingColors[set]

const toMessage = (state: ToyState): MarblingMessage => MarblingMessage.ChangedToy(state)

export const MarblingPage = Html.component({
  name: "MarblingPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    tool: Tool,
    set: ColorSet,
    ink: HexColor,
    paper: Schema.Boolean,
    undoable: Schema.Number,
    strokes: Schema.Number,
    ready: Schema.Boolean,
    finishing: Schema.Boolean,
    startOverOpen: Schema.Boolean,
    finishedOpen: Schema.Boolean,
    finished: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    drawer: PadDrawer
  }),
  message: MarblingMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: ($) => ({
      tool: "drop",
      set: "ocean",
      ink: startInk($.props.preferences.ink),
      paper: false,
      undoable: 0,
      strokes: 0,
      ready: false,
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
      PickedTool: ($, { tool }) => {
        const step = $.evolve({ tool, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedColorSet: ($, { set }) => {
        const step = $.evolve({ set, drawer: set === "crayons" ? $.model.drawer : null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedCrayon: ($, { ink }) => $.evolve({ ink, set: "crayons", drawer: null }),
      ChangedToy: ($, { undoable, strokes, ready }) => {
        const step = $.evolve({ undoable, strokes, ready, notice: strokes > $.model.strokes ? null : $.model.notice })
        const sounded = step.run(...cueIf($.props.preferences.sound && strokes > $.model.strokes, "pop"))
        return ready && $.model.finishing
          ? sounded.evolve({ finishing: false }).run(
              FinishToyArt.make({
                pictureId: appPictureId(pictureId),
                name: textFor($.props.preferences.language).strings.apps[pictureId].name
              }).pipe(
                Command.match({
                  onSuccess: ({ image, droppedOldest }) =>
                    MarblingMessage.SucceededFinishToyArt({ image, droppedOldest }),
                  onFailure: () => MarblingMessage.FailedFinishToyArt()
                })
              )
            )
          : sounded
      },
      ClickedUndo: ($) => $.run(UndoToy.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) =>
        $.evolve({ startOverOpen: false, paper: false, finishedOpen: false, notice: null }).run(ClearToy.make()),
      ClickedLayPaper: ($) => {
        if ($.model.strokes === 0 || $.model.paper) {
          return $.model
        }
        const step = $.evolve({ paper: true, finishing: true, notice: null })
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
        $.evolve({
          finishedOpen: true,
          notice: textFor($.props.preferences.language).strings.ui.saveUnavailable
        }),
      ClickedSaveArt: ($) =>
        $.run(
          SaveToyArt.make({ name: textFor($.props.preferences.language).strings.apps[pictureId].name }).pipe(
            Command.match({
              onSuccess: () => MarblingMessage.SucceededSaveToyArt(),
              onFailure: (error) => MarblingMessage.FailedSaveToyArt({ reason: error.reason })
            })
          )
        ),
      SucceededSaveToyArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveToyArt: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintArt: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedNewWater: ($) =>
        $.evolve({ paper: false, finishedOpen: false, finished: null, notice: null }).run(ClearToy.make()),
      ClickedBackToWater: ($) => $.evolve({ paper: false, finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const toolLabels: Record<MarblingTool, string> = {
        drop: strings.drop,
        stylus: strings.stylus,
        rake: strings.rake
      }
      const setLabels: Record<MarblingSet, string> = {
        ocean: strings.ocean,
        sunset: strings.sunset,
        candy: strings.candy,
        forest: strings.forest,
        crayons: strings.crayons
      }
      const pressing = model.paper && !model.ready
      const hint =
        model.paper || model.finishedOpen
          ? null
          : model.strokes === 0
            ? strings.hint
            : model.tool !== "drop" && model.strokes < 4
              ? strings.combHint
              : null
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
                  .class(toySurface, model.paper ? "cursor-default" : "")
                  .attrs({ role: "img", "aria-label": strings.board })
                  .onMount(
                    AttachMarbling({
                      settings: {
                        _tag: "Marbling",
                        tool: model.tool,
                        colors: colorsFor(model.set, model.ink),
                        paper: model.paper
                      }
                    }).pipe(Mount.map(toMessage))
                  )
              ],
              overlay: [
                hint !== null && ToyHint(h, hint),
                pressing && ToyHint(h, strings.pressing, "top"),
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
                    again: strings.newWater,
                    keep: strings.backToWater,
                    onSave: MarblingMessage.ClickedSaveArt(),
                    onPrint: MarblingMessage.ClickedPrintArt(),
                    onAgain: MarblingMessage.ClickedNewWater(),
                    onKeep: MarblingMessage.ClickedBackToWater()
                  },
                  text
                )
              ]
            : [
                TileRow(h, {
                  label: strings.tools,
                  children: MarblingTools.map((tool) =>
                    ToggleTile(h, {
                      pressed: model.tool === tool,
                      label: toolLabels[tool],
                      message: MarblingMessage.PickedTool({ tool }),
                      children: [ToolIcon(h, tool)]
                    }).key(tool)
                  )
                }),
                TileRow(h, {
                  label: strings.colors,
                  children: MarblingSets.map((set) =>
                    ToggleTile(h, {
                      pressed: model.set === set,
                      label: setLabels[set],
                      message: MarblingMessage.PickedColorSet({ set }),
                      children: [SetSwatch(h, colorsFor(set, model.ink))]
                    }).key(set)
                  )
                }),
                h.div.class("min-h-0", model.set === "crayons" ? "" : "tall:hidden").children(
                  CrayonPicker(
                    h,
                    {
                      ink: model.set === "crayons" ? model.ink : null,
                      onPick: (ink) => MarblingMessage.PickedCrayon({ ink })
                    },
                    text
                  )
                ),
                PadActions(h, [
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: MarblingMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.undoable === 0 || model.paper
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: MarblingMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: model.strokes === 0 || model.paper
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: strings.layPaper,
                    message: MarblingMessage.ClickedLayPaper(),
                    tone: "done",
                    wide: true,
                    disabled: model.strokes === 0 || model.paper
                  })
                ])
              ],
          dock: model.finishedOpen
            ? undefined
            : [
                PadDock(h, [
                  DockSwatch(h, {
                    ink: `conic-gradient(${colorsFor(model.set, model.ink).join(", ")})`,
                    label: text.strings.ui.changeColor,
                    open: model.drawer === "colors",
                    message: MarblingMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: toolLabels[model.tool],
                    open: model.drawer === "tools",
                    message: MarblingMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [ToolIcon(h, model.tool)]
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: MarblingMessage.ClickedUndo(),
                    disabled: model.undoable === 0 || model.paper
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: MarblingMessage.ClickedStartOver(),
                    disabled: model.strokes === 0 || model.paper
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: strings.layPaper,
                    message: MarblingMessage.ClickedLayPaper(),
                    tone: "done",
                    grow: true,
                    disabled: model.strokes === 0 || model.paper
                  })
                ])
              ]
        }),
        PadDrawerSheet(
          h,
          {
            open: model.drawer !== null && !model.finishedOpen,
            title: model.drawer === "tools" ? strings.tools : strings.colors,
            onClose: MarblingMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [
                    DrawerRow(h, {
                      label: strings.tools,
                      children: MarblingTools.map((tool) =>
                        ToggleTile(h, {
                          pressed: model.tool === tool,
                          label: toolLabels[tool],
                          message: MarblingMessage.PickedTool({ tool }),
                          children: [ToolIcon(h, tool)]
                        }).key(tool)
                      )
                    })
                  ]
                : [
                    DrawerRow(h, {
                      label: strings.colors,
                      children: MarblingSets.map((set) =>
                        ToggleTile(h, {
                          pressed: model.set === set,
                          label: setLabels[set],
                          message: MarblingMessage.PickedColorSet({ set }),
                          children: [SetSwatch(h, colorsFor(set, model.ink))]
                        }).key(set)
                      )
                    }),
                    DrawerSwatches(
                      h,
                      {
                        ink: model.set === "crayons" ? model.ink : null,
                        onPick: (ink) => MarblingMessage.PickedCrayon({ ink })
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
            onOpen: MarblingMessage.ClickedStartOver(),
            onClose: MarblingMessage.RequestedCloseStartOver(),
            onConfirm: MarblingMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(PaintToyLayer))
