import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { DrawingNotSaved, FinishedDrawing } from "../../commands/symmetry-pad.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { Crayons, NeonYellow } from "../../constants/palette.ts"
import { SaveFailed } from "../../domain/errors.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { Preferences } from "../../domain/preferences.ts"
import { BrushIds, PaperIds } from "../../engine/magic-brushes.ts"
import type { BrushId, PaperId } from "../../engine/magic-brushes.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { Host } from "../../services/host.ts"
import { MagicBrushPads } from "../../services/magic-brush-pads.ts"
import { button } from "../../styles/ui.ts"
import {
  DockButton,
  DockSwatch,
  DockTool,
  DrawerRow,
  DrawerSwatches,
  FinishedPanel,
  PadDock,
  PadDrawer,
  PadDrawerId,
  PadDrawerSheet,
  PadLayout,
  StartOverDialog,
  startBrushSize,
  startInk
} from "../../components/game-kit/pad-kit.ts"
import {
  BrushFace,
  BrushTiles,
  ColorSwatches,
  IconButton,
  MagicStage,
  PaperButtons,
  SizeButtons,
  StageHint
} from "../../components/game-kit/magic-controls.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { exportFile, galleryImage, saveToGallery } from "../../commands/save-artwork.ts"
import { HexColor } from "../../domain/coloring.ts"

const pictureId = "magic-brushes"

const Brush = Schema.Literals(BrushIds)
const Paper = Schema.Literals(PaperIds)

const darkPaperBrushes: ReadonlySet<BrushId> = new Set(["neon", "chalk"])

const darkCrayons: ReadonlySet<string> = new Set(["black", "dark-brown", "navy", "brown", "gray"])

const darkInks: ReadonlySet<string> = new Set(
  Crayons.filter((crayon) => darkCrayons.has(crayon.id)).map((crayon) => crayon.ink)
)

class UndoMagicStroke extends Command.Service<UndoMagicStroke>()("paint/UndoMagicStroke", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MagicBrushPads
      return () => pads.undo
    })
  )
}

class ClearMagicPad extends Command.Service<ClearMagicPad>()("paint/ClearMagicPad", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MagicBrushPads
      return () => pads.clear
    })
  )
}

class FinishMagicPainting extends Command.Service<FinishMagicPainting>()("paint/FinishMagicPainting", {
  args: { name: Schema.String },
  success: FinishedDrawing,
  error: DrawingNotSaved,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MagicBrushPads
      const gallery = yield* GalleryStore
      return ({ name }) =>
        Effect.gen(function* () {
          const canvas = yield* pads.compose(true)
          return yield* saveToGallery(gallery, {
            pictureId: appPictureId(pictureId),
            name,
            image: galleryImage(canvas)
          })
        }).pipe(Effect.mapError(() => new DrawingNotSaved()))
    })
  )
}

class SaveMagicPainting extends Command.Service<SaveMagicPainting>()("paint/SaveMagicPainting", {
  args: { name: Schema.String },
  success: Schema.Void,
  error: SaveFailed
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MagicBrushPads
      const host = yield* Host
      return ({ name }) =>
        pads.compose(false).pipe(
          Effect.mapError(() => new SaveFailed({ reason: "unavailable" })),
          Effect.flatMap((canvas) => exportFile(host, canvas, name))
        )
    })
  )
}

const MagicBrushesLayer = Layer.mergeAll(
  UndoMagicStroke.layer,
  ClearMagicPad.layer,
  FinishMagicPainting.layer,
  SaveMagicPainting.layer,
  PlayCue.layer,
  PrintImage.layer,
  GetHostFeatures.layer
).pipe(Layer.provideMerge(MagicBrushPads.layer))

const MagicBrushesMessage = UiSchema.TaggedEnum({
  PickedBrush: { brush: Brush },
  PickedCrayon: { ink: HexColor },
  PickedBrushSize: { px: Schema.Number },
  PickedPaper: { paper: Paper },
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  ChangedPad: { undoable: Schema.Number, strokes: Schema.Number },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedDone: {},
  SucceededFinishMagicPainting: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishMagicPainting: {},
  ClickedSavePainting: {},
  SucceededSaveMagicPainting: {},
  FailedSaveMagicPainting: { reason: SaveFailureReason },
  ClickedPrintPainting: {},
  ClickedPaintAgain: {},
  ClickedKeepPainting: {}
})

export const MagicBrushesPage = Html.component({
  name: "MagicBrushesPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    brush: Brush,
    ink: HexColor,
    brushSize: Schema.Number,
    paper: Paper,
    autoPaper: Schema.Boolean,
    undoable: Schema.Number,
    strokes: Schema.Number,
    startOverOpen: Schema.Boolean,
    finishedOpen: Schema.Boolean,
    finished: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    drawer: PadDrawer
  }),
  message: MagicBrushesMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: ($) => ({
      brush: "glitter",
      ink: startInk($.props.preferences.ink),
      brushSize: startBrushSize($.props.preferences.brushSize),
      paper: "white",
      autoPaper: false,
      undoable: 0,
      strokes: 0,
      startOverOpen: false,
      finishedOpen: false,
      finished: null,
      notice: null,
      drawer: null
    }),
    update: {
      PickedBrush: ($, { brush }) => {
        const wantsDark = darkPaperBrushes.has(brush)
        const empty = $.model.strokes === 0
        const toDark = wantsDark && empty && $.model.paper === "white"
        const backToWhite = !wantsDark && empty && $.model.autoPaper && $.model.paper === "black"
        const paper: PaperId = toDark ? "black" : backToWhite ? "white" : $.model.paper
        const step = $.evolve({
          brush,
          drawer: null,
          paper,
          autoPaper: toDark ? true : backToWhite ? false : $.model.autoPaper,
          ink: paper === "black" && darkInks.has($.model.ink) ? NeonYellow : $.model.ink
        })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedCrayon: ($, { ink }) =>
        $.evolve({ ink, drawer: null, brush: $.model.brush === "eraser" ? "crayon" : $.model.brush }),
      PickedBrushSize: ($, { px }) => $.evolve({ brushSize: px, drawer: null }),
      OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
      ClosedDrawer: ($) => $.evolve({ drawer: null }),
      PickedPaper: ($, { paper }) => {
        const step = $.evolve({
          paper,
          drawer: null,
          autoPaper: false,
          ink: paper === "black" && darkInks.has($.model.ink) ? NeonYellow : $.model.ink
        })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      ChangedPad: ($, { undoable, strokes }) => $.evolve({ undoable, strokes }),
      ClickedUndo: ($) => $.run(UndoMagicStroke.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) => $.evolve({ startOverOpen: false }).run(ClearMagicPad.make()),
      ClickedDone: ($) =>
        $.run(
          FinishMagicPainting.make({
            name: textFor($.props.preferences.language).strings.apps[pictureId].name
          }).pipe(
            Command.match({
              onSuccess: ({ image, droppedOldest }) =>
                MagicBrushesMessage.SucceededFinishMagicPainting({ image, droppedOldest }),
              onFailure: () => MagicBrushesMessage.FailedFinishMagicPainting()
            })
          )
        ),
      SucceededFinishMagicPainting: ($, { image, droppedOldest }) => {
        const step = $.evolve({
          finished: image,
          finishedOpen: true,
          notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
        }).run(Celebrate.make())
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      },
      FailedFinishMagicPainting: ($) =>
        $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedSavePainting: ($) =>
        $.run(
          SaveMagicPainting.make({ name: textFor($.props.preferences.language).strings.apps[pictureId].name }).pipe(
            Command.match({
              onSuccess: () => MagicBrushesMessage.SucceededSaveMagicPainting(),
              onFailure: (error) => MagicBrushesMessage.FailedSaveMagicPainting({ reason: error.reason })
            })
          )
        ),
      SucceededSaveMagicPainting: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveMagicPainting: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintPainting: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedPaintAgain: ($) => $.evolve({ finishedOpen: false, notice: null }).run(ClearMagicPad.make()),
      ClickedKeepPainting: ($) => $.evolve({ finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      return h.main.children(
        PadLayout(h, {
          header: [
            h.div.class("flex items-center gap-3").children(
              h.div.class("flex-1 min-w-0").children(
                GameHeader(h, {
                  text,
                  title: text.strings.apps[pictureId].name,
                  speak: { text: text.strings.games[pictureId].intro, preferences: h.props.preferences }
                })
              ),
              !model.finishedOpen &&
                h.div
                  .class("tall:hidden")
                  .children(
                    PaperButtons(
                      h,
                      { current: model.paper, onPick: (paper) => MagicBrushesMessage.PickedPaper({ paper }) },
                      text
                    )
                  ),
              !model.finishedOpen &&
                h.button
                  .class(
                    button("done", "gap-2"),
                    "min-h-12 text-[1.05rem] font-display disabled:opacity-40 tall:hidden"
                  )
                  .attrs({ type: "button", "aria-label": text.strings.ui.done, title: text.strings.ui.done })
                  .disabled(model.strokes === 0)
                  .on("click", MagicBrushesMessage.ClickedDone())
                  .children(Icon(h, "check"), h.span.class("compact:sr-only").children(text.strings.ui.done))
            )
          ],
          stage: [
            MagicStage(h, {
              settings: { brush: model.brush, ink: model.ink, size: model.brushSize, paper: model.paper },
              label: strings.board,
              onChange: ({ undoable, strokes }) => MagicBrushesMessage.ChangedPad({ undoable, strokes })
            }),
            model.strokes === 0 && !model.finishedOpen && StageHint(h, strings.hint)
          ],
          side: model.finishedOpen
            ? [
                FinishedPanel(
                  h,
                  {
                    notice: model.notice,
                    canSave: features.canSave,
                    canPrint: features.canPrint,
                    again: strings.paintAgain,
                    keep: strings.keepPainting,
                    onSave: MagicBrushesMessage.ClickedSavePainting(),
                    onPrint: MagicBrushesMessage.ClickedPrintPainting(),
                    onAgain: MagicBrushesMessage.ClickedPaintAgain(),
                    onKeep: MagicBrushesMessage.ClickedKeepPainting()
                  },
                  text
                )
              ]
            : [
                BrushTiles(
                  h,
                  {
                    current: model.brush,
                    ink: model.ink,
                    paper: model.paper,
                    onPick: (brush) => MagicBrushesMessage.PickedBrush({ brush })
                  },
                  text
                ),
                ColorSwatches(
                  h,
                  {
                    ink: model.ink,
                    disabled: model.brush === "eraser" || model.brush === "rainbow",
                    onPick: (ink) => MagicBrushesMessage.PickedCrayon({ ink })
                  },
                  text
                ),
                h.div.class("flex items-center gap-2 px-1 tall:px-2").children(
                  SizeButtons(
                    h,
                    { current: model.brushSize, onPick: (px) => MagicBrushesMessage.PickedBrushSize({ px }) },
                    text
                  ),
                  h.span.class("flex-1"),
                  IconButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: MagicBrushesMessage.ClickedUndo(),
                    disabled: model.undoable === 0
                  }),
                  IconButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: MagicBrushesMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  })
                ),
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
                    message: MagicBrushesMessage.OpenedDrawer({ drawer: "colors" })
                  }),
                  DockTool(h, {
                    label: strings.brushNames[model.brush],
                    open: model.drawer === "tools",
                    message: MagicBrushesMessage.OpenedDrawer({ drawer: "tools" }),
                    children: [BrushFace(h, { brush: model.brush, ink: model.ink, paper: model.paper })]
                  }),
                  DockButton(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: MagicBrushesMessage.ClickedUndo(),
                    disabled: model.undoable === 0
                  }),
                  DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: MagicBrushesMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  }),
                  DockButton(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: MagicBrushesMessage.ClickedDone(),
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
            onClose: MagicBrushesMessage.ClosedDrawer(),
            children:
              model.drawer === "tools"
                ? [
                    BrushTiles(
                      h,
                      {
                        current: model.brush,
                        ink: model.ink,
                        paper: model.paper,
                        wrap: true,
                        onPick: (brush) => MagicBrushesMessage.PickedBrush({ brush })
                      },
                      text
                    ),
                    DrawerRow(h, {
                      label: text.strings.ui.size,
                      children: [
                        SizeButtons(
                          h,
                          { current: model.brushSize, onPick: (px) => MagicBrushesMessage.PickedBrushSize({ px }) },
                          text
                        )
                      ]
                    }),
                    DrawerRow(h, {
                      label: strings.paper,
                      children: [
                        PaperButtons(
                          h,
                          { current: model.paper, onPick: (paper) => MagicBrushesMessage.PickedPaper({ paper }) },
                          text
                        )
                      ]
                    })
                  ]
                : [
                    DrawerSwatches(
                      h,
                      {
                        ink: model.ink,
                        disabled: model.brush === "eraser" || model.brush === "rainbow",
                        onPick: (ink) => MagicBrushesMessage.PickedCrayon({ ink })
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
            onOpen: MagicBrushesMessage.ClickedStartOver(),
            onClose: MagicBrushesMessage.RequestedCloseStartOver(),
            onConfirm: MagicBrushesMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(MagicBrushesLayer))
