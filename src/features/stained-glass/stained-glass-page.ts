import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { GameHeader } from "../../components/game-header.ts"
import { ClearGlass, JewelGlasses } from "../../constants/stained-glass.ts"
import type { SaveFailed } from "../../domain/errors.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  carryFills,
  clampToBox,
  filledCount,
  paintPane,
  segmentLength,
  sunAlong,
  topPaneAt
} from "../../engine/stained-glass.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { Host } from "../../services/host.ts"
import {
  FinishedPanel,
  PadAction,
  PadActions,
  PadHint,
  PadLayout,
  StartOverDialog
} from "../../components/game-kit/pad-kit.ts"
import { Palette, PaneMeter } from "./components/glass-palette.ts"
import { PickScreen } from "./components/pick-screen.ts"
import { LightSwitch, SunNudge } from "./components/scene-controls.ts"
import { GlassScene } from "./components/glass-scene.ts"
import { archOutline, config, panesOf, sunAt, toWindow, windowBox } from "../../board/glass-geometry.ts"
import { renderWindow } from "../../board/glass-picture.ts"
import type { WindowPicture } from "../../board/glass-picture.ts"
import { Design, Fills, LeadSegment, StainedGlassMessage, StainedGlassModel } from "./stained-glass-message.ts"
import type { Snapshot } from "./stained-glass-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { pointInPolygon } from "../../engine/geometry.ts"
import type { Point } from "../../engine/geometry.ts"
import { exportFile, galleryImage, saveToGallery } from "../../commands/save-artwork.ts"

const pictureId = "stained-glass"

const PictureArgs = Schema.Struct({
  design: Design,
  segments: Schema.Array(LeadSegment),
  fills: Fills,
  sun: Schema.Number,
  night: Schema.Boolean
})

class FinishWindow extends Command.Service<FinishWindow>()("stained-glass/FinishWindow", {
  args: { picture: PictureArgs, name: Schema.String },
  success: StainedGlassMessage,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return ({ picture, name }) =>
        renderWindow(picture, config.imageSize).pipe(
          Effect.flatMap((canvas) =>
            saveToGallery(gallery, { pictureId: appPictureId(pictureId), name, image: galleryImage(canvas) })
          ),
          Effect.match({
            onSuccess: ({ image, droppedOldest }) =>
              StainedGlassMessage.SucceededFinishWindow({ image, droppedOldest }),
            onFailure: () => StainedGlassMessage.FailedFinishWindow()
          })
        )
    })
  )
}

class SaveWindow extends Command.Service<SaveWindow>()("stained-glass/SaveWindow", {
  args: { picture: PictureArgs, name: Schema.String },
  success: StainedGlassMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return ({ picture, name }) =>
        renderWindow(picture, config.imageSize).pipe(
          Effect.flatMap((canvas) => exportFile(host, canvas, name)),
          Effect.match({
            onSuccess: () => StainedGlassMessage.SucceededSaveWindow(),
            onFailure: (error: SaveFailed) => StainedGlassMessage.FailedSaveWindow({ reason: error.reason })
          })
        )
    })
  )
}

const WaitForSparkle = Command.make("WaitForSparkle", { args: { key: Schema.Number } }, ({ key }) =>
  Effect.sleep(Duration.millis(config.sparkleMs)).pipe(Effect.as(StainedGlassMessage.CompletedSparkle({ key })))
)

const firstGlass = JewelGlasses[0]?.glass ?? ClearGlass

const blank = (design: StainedGlassModel["design"]) => ({
  segments: [],
  fills: design === null ? [] : panesOf(design, []).map(() => null),
  tool: design === "custom" ? ("lead" as const) : ("glass" as const),
  drag: "none" as const,
  leadStart: null,
  leadEnd: null,
  history: [],
  sparkle: null,
  notice: null
})

const snapshot = (model: StainedGlassModel): ReadonlyArray<Snapshot> =>
  [...model.history, { segments: model.segments, fills: model.fills }].slice(-config.undoLimit)

const pictureOf = (model: StainedGlassModel): WindowPicture | null =>
  model.design === null
    ? null
    : { design: model.design, segments: model.segments, fills: model.fills, sun: model.sun, night: model.night }

const isSky = (point: Point): boolean => point.y < config.skyBottom

const hintOf = (model: StainedGlassModel, text: Text): string | null => {
  const strings = text.strings.games[pictureId]
  if (model.drag !== "none") {
    return null
  }
  if (model.design === "custom" && model.tool === "lead") {
    return model.segments.length === 0 ? strings.leadHint : filledCount(model.fills) === 0 ? strings.colorHint : null
  }
  return filledCount(model.fills) === 0 ? strings.hint : null
}

export const StainedGlassPage = Html.component({
  name: "StainedGlassPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: StainedGlassModel,
  message: StainedGlassMessage,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } }
})
  .make({
    init: () => ({
      design: null,
      segments: [],
      fills: [],
      glass: firstGlass,
      tool: "glass",
      sun: config.startSun,
      night: false,
      movedSun: false,
      drag: "none",
      leadStart: null,
      leadEnd: null,
      history: [],
      sparkle: null,
      shine: 0,
      startOverOpen: false,
      finishedOpen: false,
      finished: null,
      notice: null
    }),
    update: {
      PickedDesign: ($, { design }) => {
        const step = $.evolve({ design, ...blank(design), finishedOpen: false, shine: 0 })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      ClickedChangeWindow: ($) => $.evolve({ design: null, finishedOpen: false, notice: null }),
      PickedGlass: ($, { glass }) => {
        const step = $.evolve({ glass, tool: "glass" })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      ClickedLeadTool: ($) => $.evolve({ tool: "lead" }),
      ClickedSun: ($) => {
        const step = $.evolve({ night: false })
        return step.run(...cueIf($.props.preferences.sound && $.model.night, "blip"))
      },
      ClickedMoon: ($) => {
        const step = $.evolve({ night: true })
        return step.run(...cueIf($.props.preferences.sound && !$.model.night, "blip"))
      },
      PressedScene: ($, { x, y }) => {
        const model = $.model
        if (model.design === null || model.finishedOpen) {
          return model
        }
        const press = { x, y }
        const spot = sunAt(model.sun)
        if (Math.hypot(spot.x - x, spot.y - y) <= config.grabRadius || isSky(press)) {
          return $.evolve({ drag: "sun", sun: sunAlong(x, config.sky), movedSun: true })
        }
        const local = toWindow(press)
        if (!pointInPolygon(local, archOutline)) {
          return model
        }
        if (model.design === "custom" && model.tool === "lead") {
          return $.evolve({ drag: "lead", leadStart: local, leadEnd: local })
        }
        const panes = panesOf(model.design, model.segments)
        const pane = topPaneAt(panes, local)
        const painted = paintPane(model.fills, panes.length, pane, model.glass)
        if (painted === null) {
          return model
        }
        const { fills, complete } = painted
        const key = model.shine + 1
        const step = $.evolve({
          fills,
          history: snapshot(model),
          sparkle: { pane, key },
          shine: key,
          notice: complete ? textFor($.props.preferences.language).strings.games[pictureId].allFilled : null
        }).run(WaitForSparkle.make({ key }))
        const sounded = step.run(...cueIf($.props.preferences.sound, complete ? "fanfare" : "blip"))
        return complete ? sounded.run(Celebrate.make({})) : sounded
      },
      MovedPointer: ($, { x, y }) => {
        switch ($.model.drag) {
          case "sun":
            return $.evolve({ sun: sunAlong(x, config.sky) })
          case "lead":
            return $.evolve({ leadEnd: clampToBox(toWindow({ x, y }), windowBox, config.leadMargin) })
          case "none":
            return $.model
        }
      },
      ReleasedScene: ($) => {
        const model = $.model
        const start = model.leadStart
        const end = model.leadEnd
        const released = $.evolve({ drag: "none", leadStart: null, leadEnd: null })
        if (model.drag !== "lead" || model.design === null || start === null || end === null) {
          return released
        }
        const segment = { a: start, b: end }
        if (segmentLength(segment) < config.minLead) {
          return released
        }
        const before = panesOf(model.design, model.segments)
        const segments = [...model.segments, segment]
        const after = panesOf(model.design, segments)
        if (after.length === before.length) {
          return released
        }
        const step = $.evolve({
          drag: "none",
          leadStart: null,
          leadEnd: null,
          segments,
          fills: carryFills(before, model.fills, after),
          history: snapshot(model)
        })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      },
      CompletedSparkle: ($, { key }) => ($.model.sparkle?.key === key ? $.evolve({ sparkle: null }) : $.model),
      ClickedUndo: ($) => {
        const last = $.model.history.at(-1)
        return last === undefined
          ? $.model
          : $.evolve({
              segments: last.segments,
              fills: last.fills,
              history: $.model.history.slice(0, -1),
              sparkle: null,
              notice: null
            })
      },
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) => $.evolve({ startOverOpen: false, ...blank($.model.design) }),
      ClickedDone: ($) => {
        const picture = pictureOf($.model)
        return picture === null
          ? $.model
          : $.run(
              FinishWindow.make({
                picture,
                name: textFor($.props.preferences.language).strings.apps[pictureId].name
              })
            )
      },
      SucceededFinishWindow: ($, { image, droppedOldest }) => {
        const step = $.evolve({
          finished: image,
          finishedOpen: true,
          notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
        }).run(Celebrate.make({}))
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      },
      FailedFinishWindow: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedSaveWindow: ($) => {
        const picture = pictureOf($.model)
        return picture === null
          ? $.model
          : $.run(
              SaveWindow.make({ picture, name: textFor($.props.preferences.language).strings.apps[pictureId].name })
            )
      },
      SucceededSaveWindow: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveWindow: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintWindow: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedNewWindow: ($) => $.evolve({ design: null, finishedOpen: false, notice: null }),
      ClickedKeepColoring: ($) => $.evolve({ finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const header = GameHeader(h, {
        text,
        title: text.strings.apps[pictureId].name,
        speak: { text: text.strings.games[pictureId].intro, preferences: h.props.preferences }
      })
      if (model.design === null) {
        return PickScreen(h, header, text)
      }
      const panes = panesOf(model.design, model.segments)
      const hint = hintOf(model, text)
      const filled = filledCount(model.fills)
      const lead =
        model.drag === "lead" && model.leadStart !== null && model.leadEnd !== null
          ? { a: model.leadStart, b: model.leadEnd }
          : null
      return h.main.children(
        PadLayout(h, {
          aspect: 8 / 11,
          header: [header],
          stage: [
            h.div.class("contents").children(
              GlassScene(h, {
                panes,
                fills: model.fills,
                sun: model.sun,
                night: model.night,
                lead,
                sparkle: model.sparkle,
                shine: model.shine,
                dragging: model.drag !== "none",
                label: `${strings.board}: ${strings[model.design]}`
              }).children(
                LightSwitch(h, model.night, text),
                hint !== null && PadHint(h, hint),
                hint === null && filled > 0 && !model.movedSun && model.drag === "none" && SunNudge(h, model, text)
              )
            )
          ],
          side: model.finishedOpen
            ? [
                FinishedPanel(
                  h,
                  {
                    notice: model.notice,
                    canSave: features.canSave,
                    canPrint: features.canPrint,
                    again: strings.newWindow,
                    keep: strings.keepColoring,
                    onSave: StainedGlassMessage.ClickedSaveWindow(),
                    onPrint: StainedGlassMessage.ClickedPrintWindow(),
                    onAgain: StainedGlassMessage.ClickedNewWindow(),
                    onKeep: StainedGlassMessage.ClickedKeepColoring()
                  },
                  text
                )
              ]
            : [
                h.span.class("font-display text-[1.3rem] leading-tight tall:hidden").children(strings[model.design]),
                Palette(h, model, text),
                PaneMeter(h, filled, panes.length, text),
                model.notice !== null &&
                  h.p
                    .class("m-0 font-display text-[1.05rem] leading-tight text-balance tall:hidden")
                    .attr("role", "status")
                    .children(model.notice),
                PadActions(h, [
                  PadAction(h, {
                    icon: "window",
                    label: strings.newWindow,
                    message: StainedGlassMessage.ClickedChangeWindow(),
                    iconOnly: true
                  }),
                  PadAction(h, {
                    icon: "undo",
                    label: text.strings.ui.undo,
                    message: StainedGlassMessage.ClickedUndo(),
                    iconOnly: true,
                    disabled: model.history.length === 0
                  }),
                  PadAction(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: StainedGlassMessage.ClickedStartOver(),
                    iconOnly: true,
                    disabled: filled === 0 && model.segments.length === 0
                  }),
                  PadAction(h, {
                    icon: "check",
                    label: text.strings.ui.done,
                    message: StainedGlassMessage.ClickedDone(),
                    tone: "done",
                    wide: true,
                    disabled: filled === 0,
                    glow: filled === panes.length && panes.length > 1
                  })
                ])
              ]
        }),
        StartOverDialog(
          h,
          {
            open: model.startOverOpen,
            body: strings.startOverBody,
            onOpen: StainedGlassMessage.ClickedStartOver(),
            onClose: StainedGlassMessage.RequestedCloseStartOver(),
            onConfirm: StainedGlassMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(FinishWindow.layer, SaveWindow.layer, PlayCue.layer, PrintImage.layer, GetHostFeatures.layer)
    )
  )
