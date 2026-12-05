import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import type { IconName } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { BrushSizes } from "../../constants/palette.ts"
import { StickerMakerCrayons } from "../../constants/sticker-maker.ts"
import { Stickers } from "../../constants/stickers.ts"
import { Ink } from "../../domain/coloring.ts"
import { Preferences } from "../../domain/preferences.ts"
import { plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { loadImage } from "../../platform/images.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { ListMyStickers, MyStickersTag } from "../../queries/list-my-stickers.ts"
import { Host } from "../../services/host.ts"
import { MyStickerStore } from "../../services/my-sticker-store.ts"
import type { MySticker } from "../../services/my-sticker-store.ts"
import { StickerPads } from "../../services/sticker-pads.ts"
import { button, ui } from "../../styles/ui.ts"
import { MakerTray } from "./components/maker-tray.ts"
import { MyStickerGrid } from "./components/my-sticker-grid.ts"
import { checker, StickerPadCanvas } from "./components/sticker-pad-canvas.ts"
import { stickerImage, stickerSheet } from "../../board/sticker-image.ts"
import { MakerView, PadTool, StickerMakerEvents, StickerMakerMessage } from "./sticker-maker-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { StickerId } from "../../domain/ids.ts"
import { BasicInks } from "../../constants/basic-colors.ts"

class UndoPad extends Command.Service<UndoPad>()("stickers/UndoPad", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* StickerPads
      return () => pads.undo
    })
  )
}

class ClearPad extends Command.Service<ClearPad>()("stickers/ClearPad", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* StickerPads
      return () => pads.clear
    })
  )
}

class MakeSticker extends Command.Service<MakeSticker>()("stickers/MakeSticker", {
  success: StickerMakerMessage,
  invalidates: () => [MyStickersTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* StickerPads
      const store = yield* MyStickerStore
      return () =>
        Effect.gen(function* () {
          const drawing = yield* pads.drawing
          const image = yield* stickerImage(drawing).pipe(Effect.orDie)
          if (image === null) {
            return StickerMakerMessage.FailedMakeSticker({ reason: "empty" })
          }
          const id = StickerId.make(`${AppConfig.stickerMaker.idPrefix}${crypto.randomUUID()}`)
          const added = yield* store.add({ id, image, madeAt: Date.now() })
          return StickerMakerMessage.SucceededMakeSticker({ id, image, droppedOldest: added.droppedOldest })
        }).pipe(
          Effect.catchTag("BoardNotReady", () =>
            Effect.succeed(StickerMakerMessage.FailedMakeSticker({ reason: "empty" }))
          ),
          Effect.catchTags({
            StorageFull: () => Effect.succeed(StickerMakerMessage.FailedMakeSticker({ reason: "full" })),
            StorageUnavailable: () => Effect.succeed(StickerMakerMessage.FailedMakeSticker({ reason: "full" }))
          })
        )
    })
  )
}

class DeleteMySticker extends Command.Service<DeleteMySticker>()("stickers/DeleteMySticker", {
  args: { id: StickerId },
  invalidates: () => [MyStickersTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* MyStickerStore
      return ({ id }) =>
        store
          .remove(id)
          .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
    })
  )
}

class PrintStickerSheet extends Command.Service<PrintStickerSheet>()("stickers/PrintStickerSheet", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* MyStickerStore
      const host = yield* Host
      return () =>
        store.list.pipe(
          Effect.flatMap((stickers) =>
            Effect.forEach(stickers, (sticker) => loadImage(sticker.image).pipe(Effect.option), {
              concurrency: "unbounded"
            })
          ),
          Effect.map((loaded) => loaded.flatMap((image) => (image._tag === "Some" ? [image.value] : []))),
          Effect.flatMap((images) =>
            images.length === 0 ? Effect.void : stickerSheet(images).pipe(Effect.flatMap((sheet) => host.print(sheet)))
          ),
          Effect.catchTags({ ImageLoadFailed: () => Effect.void, CanvasContextUnavailable: () => Effect.void })
        )
    })
  )
}

const DefaultInk: Ink = StickerMakerCrayons[0]?.ink ?? BasicInks.red
const DefaultPart = Stickers[0]?.id ?? StickerId.make("star")
const DefaultBrush = BrushSizes[1]?.px ?? 28

const stickersOf = (result: AsyncResult.AsyncResult<ReadonlyArray<MySticker>, unknown>): ReadonlyArray<MySticker> =>
  AsyncResult.getOrElse(result, (): ReadonlyArray<MySticker> => [])

const ViewTab = (
  h: Html.H<StickerMakerMessage>,
  view: MakerView,
  current: MakerView,
  icon: IconName,
  label: string,
  badge: number | null
) =>
  h.button
    .class(
      button("plain", "gap-2"),
      "min-h-12 text-[1.05rem] active:scale-95 motion-reduce:active:scale-100",
      view === current && "bg-sun"
    )
    .attrs({ type: "button", "aria-pressed": String(view === current) })
    .on("click", StickerMakerMessage.PickedView({ view }))
    .children(
      Icon(h, icon),
      label,
      badge !== null &&
        badge > 0 &&
        h.span
          .class("grid place-items-center min-w-7 h-7 px-1.5 rounded-full bg-ink text-white text-[0.85rem]")
          .children(String(badge))
    )

const MadeScreen = (h: Html.H<StickerMakerMessage>, image: string, notice: string | null, text: Text) => {
  const strings = text.strings.games["sticker-maker"]
  return h.section
    .class(`flex-1 min-h-0 flex flex-col items-center justify-center gap-4 p-4 ${ui.panel} text-center`)
    .children(
      h.div
        .class(
          "grid place-items-center w-[min(78vw,44dvh,380px)] aspect-square border-3 border-ink rounded-5xl shadow-hard-6 motion-safe:animate-swirl",
          checker
        )
        .children(h.img.class("block size-full").attrs({ src: image, alt: strings.mySticker })),
      h.h2.class("m-0 font-display text-[clamp(1.6rem,5vw,2.2rem)] leading-tight").children(strings.made),
      h.p.class("m-0 text-muted text-[1.05rem] text-balance").children(strings.madeHint),
      notice !== null &&
        h.p
          .class("m-0 px-4 py-2 border-3 border-ink rounded-2xl bg-butter text-[0.95rem]")
          .attr("role", "status")
          .children(notice),
      h.div.class("flex flex-wrap justify-center gap-3").children(
        h.button
          .class(button("primary", "gap-2"), "min-h-14 px-5 font-display text-[1.15rem]")
          .attr("type", "button")
          .on("click", StickerMakerMessage.ClickedMakeAnother())
          .children(Icon(h, "plus"), strings.makeAnother),
        h.button
          .class(button("plain", "gap-2"), "min-h-14 px-5 font-display text-[1.15rem]")
          .attr("type", "button")
          .on("click", StickerMakerMessage.PickedView({ view: "mine" }))
          .children(Icon(h, "gallery"), strings.mine)
      )
    )
}

const StickerMakerDef = Html.component({
  name: "StickerMakerPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    view: MakerView,
    tool: PadTool,
    ink: Ink,
    brushSize: Schema.Number,
    part: Schema.String,
    blank: Schema.Boolean,
    canUndo: Schema.Boolean,
    busy: Schema.Boolean,
    made: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    deleting: Schema.NullOr(Schema.String),
    padKey: Schema.Number
  }),
  message: StickerMakerMessage,
  events: StickerMakerEvents,
  queries: {
    stickers: { query: ListMyStickers, args: () => ({}) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  }
})

export const StickerMakerPageNoDeps = StickerMakerDef.make({
  init: () => ({
    view: "make",
    tool: "draw",
    ink: DefaultInk,
    brushSize: DefaultBrush,
    part: DefaultPart,
    blank: true,
    canUndo: false,
    busy: false,
    made: null,
    notice: null,
    deleting: null,
    padKey: 0
  }),
  update: {
    PickedView: ($, { view }) => $.evolve({ view, deleting: null, notice: null }),
    PickedTool: ($, { tool }) => {
      const step = $.evolve({ tool, notice: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedInk: ($, { ink }) => {
      const step = $.evolve({ ink, tool: "draw", notice: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedBrushSize: ($, { px }) => {
      const step = $.evolve({ brushSize: px, notice: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedPart: ($, { part }) => {
      const step = $.evolve({ part, tool: "parts", notice: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedUndo: ($) => $.evolve({ notice: null }).run(UndoPad.make()),
    ClickedClear: ($) => $.evolve({ notice: null }).run(ClearPad.make()),
    ClickedMake: ($) =>
      $.model.busy
        ? $.model
        : $.model.blank
          ? $.evolve({ notice: textFor($.props.preferences.language).strings.games["sticker-maker"].drawFirst })
          : $.evolve({ busy: true, notice: null }).run(MakeSticker.make()),
    FailedAttachPad: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.loadFailed }),
    ChangedPad: ($, { blank, canUndo, placed }) => {
      const step = $.evolve({ blank, canUndo, notice: null })
      return step.run(...cueIf(placed === "part" && $.props.preferences.sound, "pop"))
    },
    SucceededMakeSticker: ($, { id, image, droppedOldest }) => {
      const step = $.evolve({
        busy: false,
        made: image,
        notice: droppedOldest
          ? textFor($.props.preferences.language).strings.games["sticker-maker"].droppedOldest
          : null
      })
        .run(Celebrate.make({}))
        .emit(StickerMakerEvents.RequestedPreferences({ preferences: { ...$.props.preferences, sticker: id } }))
      return step.run(...cueIf($.props.preferences.sound, "fanfare"))
    },
    FailedMakeSticker: ($, { reason }) => {
      const strings = textFor($.props.preferences.language).strings.games["sticker-maker"]
      return $.evolve({ busy: false, notice: reason === "empty" ? strings.drawFirst : strings.noRoom })
    },
    ClickedMakeAnother: ($) =>
      $.evolve({
        view: "make",
        made: null,
        blank: true,
        canUndo: false,
        notice: null,
        padKey: (key) => key + 1
      }),
    ClickedDelete: ($, { id }) => {
      if ($.model.deleting !== id) {
        const step = $.evolve({ deleting: id })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      }
      const step = $.evolve({ deleting: null }).run(DeleteMySticker.make({ id }))
      const sounded = step.run(...cueIf($.props.preferences.sound, "pop"))
      return $.props.preferences.sticker === id
        ? sounded.emit(
            StickerMakerEvents.RequestedPreferences({ preferences: { ...$.props.preferences, sticker: DefaultPart } })
          )
        : sounded
    },
    ClickedPrintSheet: ($) => $.run(PrintStickerSheet.make())
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games["sticker-maker"]
    const stickers = stickersOf(h.queries.stickers)
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    const making = model.view === "make"
    return h.main
      .attr("data-playing", "")
      .class(
        "flex flex-col gap-3 h-[calc(100dvh-var(--bar-space))] max-w-[1280px] mx-auto overflow-hidden pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pl-(--gutter-left) pr-(--gutter-right) compact:gap-2"
      )
      .children(
        h.div.class("flex flex-wrap items-center gap-x-4 gap-y-2").children(
          GameHeader(h, {
            text,
            title: text.strings.apps["sticker-maker"].name,
            speak: { text: text.strings.games["sticker-maker"].intro, preferences: h.props.preferences }
          }).class("flex-1 min-w-[min(100%,300px)]"),
          h.div
            .class("flex gap-2")
            .children(
              ViewTab(h, "make", model.view, "brush", strings.make, null),
              ViewTab(h, "mine", model.view, "sticker", strings.mine, stickers.length)
            )
        ),
        model.made !== null && making
          ? MadeScreen(h, model.made, model.notice, text)
          : h.div
              .class(
                "flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)_auto] gap-4 tall:grid-cols-1 tall:grid-rows-[minmax(0,1fr)_auto] tall:gap-2.5",
                !making && "hidden"
              )
              .children(
                h.div.class("min-h-0 min-w-0 grid place-items-center @container-size").children(
                  StickerPadCanvas(
                    h,
                    {
                      settings: { tool: model.tool, ink: model.ink, brushSize: model.brushSize, part: model.part },
                      padKey: model.padKey,
                      blank: model.blank,
                      notice: model.notice
                    },
                    text
                  )
                ),
                MakerTray(
                  h,
                  {
                    tool: model.tool,
                    ink: model.ink,
                    brushSize: model.brushSize,
                    part: model.part,
                    blank: model.blank,
                    canUndo: model.canUndo,
                    busy: model.busy
                  },
                  text
                )
              ),
        !making &&
          h.section
            .class("flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto p-1 pb-4")
            .children(
              stickers.length > 0 &&
                h.div
                  .class("flex flex-wrap items-center gap-3")
                  .children(
                    h.p
                      .class("m-0 mr-auto font-display text-[1.2rem]")
                      .children(plural(text, strings.count, stickers.length)),
                    features.canPrint &&
                      h.button
                        .class(button("primary", "gap-2"), "min-h-12 px-4 font-display text-[1.05rem]")
                        .attr("type", "button")
                        .on("click", StickerMakerMessage.ClickedPrintSheet())
                        .children(Icon(h, "printer"), strings.printSheet)
                  ),
              MyStickerGrid(h, { stickers, deleting: model.deleting }, text)
            )
      )
  }
})

export const StickerMakerPage = StickerMakerPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      UndoPad.layer,
      ClearPad.layer,
      MakeSticker.layer,
      DeleteMySticker.layer,
      PrintStickerSheet.layer,
      ListMyStickers.layer,
      GetHostFeatures.layer,
      PlayCue.layer
    ).pipe(Layer.provideMerge(StickerPads.layer))
  )
)
