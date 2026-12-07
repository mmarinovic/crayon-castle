import { Command, Component } from "@effect/ui"
import { Html, HtmlSubscription } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { PaperColors, WhitePaper } from "../../constants/fold-and-snip.ts"
import type { SaveFailed } from "../../domain/errors.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  advanceAnim,
  dollCut,
  foldScene,
  foldSpec,
  Folds,
  judgeCut,
  punchCut,
  simplifyStroke,
  squareBox,
  strokeToCut
} from "../../engine/fold-and-snip.ts"
import type { Box, Cut, Fold, FoldSpec } from "../../engine/fold-and-snip.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { Host } from "../../services/host.ts"
import { PadAction, PadActions, PadHint, PadLayout, StartOverDialog } from "../../components/game-kit/pad-kit.ts"
import { OpenPanel } from "./components/open-panel.ts"
import { PickScreen } from "./components/pick-screen.ts"
import { SnipBoard } from "./components/snip-board.ts"
import { SnipTools } from "./components/snip-tools.ts"
import { CutShape, FoldAndSnipMessage, FoldAndSnipModel, FoldKind } from "./fold-and-snip-message.ts"
import { renderPaper } from "../../board/paper-picture.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { exportFile, galleryImage, saveToGallery } from "../../commands/save-artwork.ts"
import { memoRecent } from "../../engine/memo.ts"

const pictureId = "fold-and-snip"
const config = AppConfig.foldAndSnip

const PictureArgs = Schema.Struct({ fold: FoldKind, cuts: Schema.Array(CutShape), paper: Schema.String })

class SavePaperToGallery extends Command.Service<SavePaperToGallery>()("fold-and-snip/SavePaperToGallery", {
  args: { picture: PictureArgs, name: Schema.String },
  success: FoldAndSnipMessage,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return ({ picture, name }) =>
        Effect.sync(() => galleryImage(renderPaper(picture, config.imageSize, false))).pipe(
          Effect.flatMap((image) => saveToGallery(gallery, { pictureId: appPictureId(pictureId), name, image })),
          Effect.match({
            onSuccess: (added) => FoldAndSnipMessage.SucceededSaveToGallery({ droppedOldest: added.droppedOldest }),
            onFailure: () => FoldAndSnipMessage.FailedSaveToGallery()
          })
        )
    })
  )
}

class PrintPaper extends Command.Service<PrintPaper>()("fold-and-snip/PrintPaper", {
  args: { picture: PictureArgs }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return ({ picture }) =>
        Effect.sync(() => renderPaper(picture, config.imageSize, true).toDataURL(AppConfig.download.imageType)).pipe(
          Effect.flatMap((image) => host.print(image)),
          Effect.catchTag("ImageLoadFailed", () => Effect.void)
        )
    })
  )
}

class SavePaperFile extends Command.Service<SavePaperFile>()("fold-and-snip/SavePaperFile", {
  args: { picture: PictureArgs, name: Schema.String },
  success: FoldAndSnipMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return ({ picture, name }) =>
        exportFile(host, renderPaper(picture, config.imageSize, false), name).pipe(
          Effect.match({
            onSuccess: () => FoldAndSnipMessage.SucceededSaveFile(),
            onFailure: (error: SaveFailed) => FoldAndSnipMessage.FailedSaveFile({ reason: error.reason })
          })
        )
    })
  )
}

const WaitForFall = Command.make("WaitForFall", { args: { id: Schema.Number } }, ({ id }) =>
  Effect.sleep(Duration.millis(config.fallDelayMs)).pipe(Effect.as(FoldAndSnipMessage.CompletedFall({ id })))
)

const specOf = memoRecent(Folds.length, (fold: Fold): FoldSpec => foldSpec(fold))

const wedgeBox = (spec: FoldSpec): Box => squareBox(spec.wedge, config.wedgePadding)
const sheetBox = (spec: FoldSpec): Box => squareBox(spec.sheet, config.sheetPadding)

const sceneOf = (model: FoldAndSnipModel) => {
  const spec = specOf(model.fold)
  const boxes = { open: sheetBox(spec), folded: wedgeBox(spec) }
  const motion = model.phase === "pick" ? "open" : model.phase === "snipping" ? "folded" : model.phase
  return foldScene(spec, boxes, motion, model.anim, config.zoomShare)
}

const pictureOf = (model: FoldAndSnipModel) => ({ fold: model.fold, cuts: model.cuts, paper: model.paper })

const hintOf = (model: FoldAndSnipModel, text: Text): string | null => {
  const strings = text.strings.games[pictureId]
  switch (model.phase) {
    case "folding":
      return strings.folding
    case "snipping":
      if (model.pressing) {
        return null
      }
      if (model.hint !== null) {
        return model.hint === "keep" ? strings.keepSome : strings.missed
      }
      if (model.cuts.length > 0) {
        return null
      }
      return model.fold === "accordion"
        ? strings.dollHint
        : model.tool === "scissors"
          ? strings.hint
          : strings.punchHint
    default:
      return null
  }
}

interface CutOutcome {
  readonly fields: Pick<FoldAndSnipModel, "hint"> & Partial<Pick<FoldAndSnipModel, "cuts" | "falling" | "nextId">>
  readonly id: number | null
}
const applyCut = (model: FoldAndSnipModel, cut: Cut): CutOutcome => {
  const verdict = judgeCut(specOf(model.fold), model.cuts, cut, config)
  if (verdict !== "cut") {
    return { fields: { hint: verdict }, id: null }
  }
  const id = model.nextId
  return {
    fields: { cuts: [...model.cuts, cut], falling: [...model.falling, { id, cut }], nextId: id + 1, hint: null },
    id
  }
}

const playing = (model: FoldAndSnipModel) => model.phase === "folding" || model.phase === "unfolding"

export const FoldAndSnipPage = Html.component({
  name: "FoldAndSnipPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: FoldAndSnipModel,
  message: FoldAndSnipMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: () => ({
      phase: "pick",
      fold: "snowflake",
      paper: PaperColors[0]?.paper ?? WhitePaper,
      cuts: [],
      tool: "scissors",
      stroke: [],
      pressing: false,
      falling: [],
      nextId: 1,
      anim: 0,
      reduced: false,
      hint: null,
      saved: false,
      notice: null,
      startOverOpen: false
    }),
    update: {
      PickedPaper: ($, { paper }) => {
        const step = $.evolve({ paper, saved: false, notice: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      PickedFold: ($, { fold }) => {
        const step = $.evolve({
          fold,
          phase: $.model.reduced ? "snipping" : "folding",
          anim: 0,
          cuts: [],
          stroke: [],
          pressing: false,
          falling: [],
          tool: "scissors",
          hint: null,
          saved: false,
          notice: null
        })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      ChangedMotion: ($, { reduced }) => $.evolve({ reduced }),
      Ticked: ($, { delta }) => {
        const model = $.model
        if (!playing(model)) {
          return model
        }
        const length = model.phase === "folding" ? config.foldMs : config.unfoldMs
        const anim = model.reduced ? 1 : advanceAnim(model.anim, delta, length, config.maxFrameMs)
        if (anim < 1) {
          return $.evolve({ anim })
        }
        if (model.phase === "folding") {
          const step = $.evolve({ anim: 0, phase: "snipping" })
          return step.run(...cueIf($.props.preferences.sound, "blip"))
        }
        const step = $.evolve({ anim: 0, phase: "open", saved: false, notice: null }).run(Celebrate.make({}))
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      },
      PickedTool: ($, { tool }) => {
        const step = $.evolve({ tool, hint: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      ClickedDoll: ($) => {
        const outcome = applyCut($.model, dollCut())
        const step = $.evolve(outcome.fields)
        if (outcome.id === null) {
          return step
        }
        const falling = step.run(WaitForFall.make({ id: outcome.id }))
        return falling.run(...cueIf($.props.preferences.sound, "pop"))
      },
      PressedPaper: ($, point) => {
        const model = $.model
        if (model.phase !== "snipping") {
          return model
        }
        if (model.tool === "scissors") {
          return $.evolve({ stroke: [point], pressing: true, hint: null })
        }
        const outcome = applyCut(
          model,
          punchCut(model.tool, point, wedgeBox(specOf(model.fold)).size * config.punchSize)
        )
        const step = $.evolve(outcome.fields)
        if (outcome.id === null) {
          return step
        }
        const falling = step.run(WaitForFall.make({ id: outcome.id }))
        return falling.run(...cueIf($.props.preferences.sound, "pop"))
      },
      MovedPointer: ($, point) => {
        const model = $.model
        const last = model.stroke.at(-1)
        if (!model.pressing || last === undefined) {
          return model
        }
        const gap = wedgeBox(specOf(model.fold)).size * config.strokeGap
        return Math.hypot(point.x - last.x, point.y - last.y) < gap
          ? model
          : $.evolve({ stroke: [...model.stroke, point] })
      },
      ReleasedPaper: ($) => {
        const model = $.model
        if (!model.pressing) {
          return model
        }
        const spec = specOf(model.fold)
        const size = wedgeBox(spec).size
        const stroke = simplifyStroke(model.stroke, size * config.strokeGap)
        const cut = strokeToCut(spec.wedge, stroke, {
          closeGap: size * config.closeGap,
          edgeGap: size * config.edgeGap,
          samples: config.samples
        })
        const released = $.evolve({ stroke: [], pressing: false })
        if (cut === null) {
          return stroke.length < 3 ? released : $.evolve({ stroke: [], pressing: false, hint: "missed" })
        }
        const outcome = applyCut(model, cut)
        const step = $.evolve({ ...outcome.fields, stroke: [], pressing: false })
        if (outcome.id === null) {
          return step
        }
        const falling = step.run(WaitForFall.make({ id: outcome.id }))
        return falling.run(...cueIf($.props.preferences.sound, "pop"))
      },
      CompletedFall: ($, { id }) => $.evolve({ falling: (falling) => falling.filter((piece) => piece.id !== id) }),
      ClickedUndo: ($) => $.evolve({ cuts: (cuts) => cuts.slice(0, -1), hint: null }),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) => $.evolve({ startOverOpen: false, cuts: [], hint: null, falling: [] }),
      ClickedUnfold: ($) => {
        const model = $.model
        if (model.phase !== "snipping") {
          return model
        }
        if (model.reduced) {
          const step = $.evolve({ phase: "open", anim: 0, saved: false, notice: null }).run(Celebrate.make({}))
          return step.run(...cueIf($.props.preferences.sound, "fanfare"))
        }
        const step = $.evolve({ phase: "unfolding", anim: 0, stroke: [], pressing: false, hint: null })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      ClickedToGallery: ($) =>
        $.run(
          SavePaperToGallery.make({
            picture: pictureOf($.model),
            name: textFor($.props.preferences.language).strings.apps[pictureId].name
          })
        ),
      SucceededSaveToGallery: ($, { droppedOldest }) => {
        const text = textFor($.props.preferences.language)
        const step = $.evolve({
          saved: true,
          notice: droppedOldest ? text.strings.ui.galleryFull : text.strings.ui.finishedBody
        })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      FailedSaveToGallery: ($) =>
        $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedPrint: ($) => $.run(PrintPaper.make({ picture: pictureOf($.model) })),
      ClickedSaveFile: ($) =>
        $.run(
          SavePaperFile.make({
            picture: pictureOf($.model),
            name: textFor($.props.preferences.language).strings.apps[pictureId].name
          })
        ),
      SucceededSaveFile: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveFile: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedRefold: ($) => {
        const step = $.evolve({ phase: $.model.reduced ? "snipping" : "folding", anim: 0, notice: null })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      ClickedNewPaper: ($) => $.evolve({ phase: "pick", cuts: [], falling: [], notice: null, saved: false })
    },
    subscriptions: ({ model }) => [
      HtmlSubscription.onMediaQuery("(prefers-reduced-motion: reduce)", (reduced) =>
        FoldAndSnipMessage.ChangedMotion({ reduced })
      ),
      playing(model) && HtmlSubscription.onAnimationFrame((delta) => FoldAndSnipMessage.Ticked({ delta }))
    ],
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const header = GameHeader(h, {
        text,
        title: text.strings.apps[pictureId].name,
        speak: { text: text.strings.games[pictureId].intro, preferences: h.props.preferences }
      })
      if (model.phase === "pick") {
        return PickScreen(h, header, model.paper, text)
      }
      const spec = specOf(model.fold)
      const scene = sceneOf(model)
      const hint = hintOf(model, text)
      const busy = playing(model)
      return h.main.children(
        PadLayout(h, {
          aspect: 1,
          header: [header],
          stage: [
            SnipBoard(h, {
              spec,
              cuts: model.cuts,
              paper: model.paper,
              frames: scene.frames,
              box: scene.box,
              snipping: model.phase === "snipping",
              open: model.phase === "open",
              stroke: model.stroke,
              pressing: model.pressing,
              falling: model.falling,
              label: `${strings.board}: ${strings[model.fold]}`
            }).children(hint !== null && PadHint(h, hint))
          ],
          side:
            model.phase === "open"
              ? [OpenPanel(h, model, features, text)]
              : [
                  h.span.class("font-display text-[1.3rem] leading-tight tall:hidden").children(strings[model.fold]),
                  SnipTools(h, model, text),
                  PadActions(h, [
                    PadAction(h, {
                      icon: "undo",
                      label: text.strings.ui.undo,
                      message: FoldAndSnipMessage.ClickedUndo(),
                      iconOnly: true,
                      disabled: busy || model.cuts.length === 0
                    }),
                    PadAction(h, {
                      icon: "trash",
                      label: text.strings.ui.startOver,
                      message: FoldAndSnipMessage.ClickedStartOver(),
                      iconOnly: true,
                      disabled: busy || model.cuts.length === 0
                    }),
                    PadAction(h, {
                      icon: "unfold",
                      label: strings.unfold,
                      message: FoldAndSnipMessage.ClickedUnfold(),
                      tone: "primary",
                      wide: true,
                      disabled: busy,
                      glow: !busy && model.cuts.length >= 2
                    })
                  ])
                ]
        }),
        StartOverDialog(
          h,
          {
            open: model.startOverOpen,
            body: strings.startOverBody,
            onOpen: FoldAndSnipMessage.ClickedStartOver(),
            onClose: FoldAndSnipMessage.RequestedCloseStartOver(),
            onConfirm: FoldAndSnipMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(
        SavePaperToGallery.layer,
        PrintPaper.layer,
        SavePaperFile.layer,
        PlayCue.layer,
        GetHostFeatures.layer
      )
    )
  )
