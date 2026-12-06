import { Command, Component } from "@effect/ui"
import type { View } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { Celebrate } from "../../commands/celebrate.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { galleryImage, saveToGallery } from "../../commands/save-artwork.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { BowColorIds, BowInks, KiteColorIds, KitePatternIds, KiteShapeIds } from "../../constants/kite-maker.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  addBow,
  allPainted,
  blankPanels,
  canFly,
  flightAt,
  flightDone,
  kiteHeight,
  kiteSvg,
  paintPanel,
  paintedCount,
  removeBow
} from "../../engine/kite-maker.ts"
import { fill, textFor } from "../../i18n/text.ts"
import { svgCanvas } from "../../platform/images.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { button, titleFit } from "../../styles/ui.ts"
import { KiteArt, Swatch } from "./components/kite-art.ts"
import { SkyScene } from "./components/sky-scene.ts"
import { Game, KiteMakerEvents, KiteMakerMessage, KiteMakerModel, config, strings } from "./kite-maker-message.ts"
import type { KiteMakerMessage as KiteMakerMessageType, KitePhase } from "./kite-maker-message.ts"

export const WaitForGust = Command.make("WaitForGust", { mode: "switch", args: { gust: Schema.Number } }, ({ gust }) =>
  Effect.sleep(Duration.millis(config.gustMs)).pipe(Effect.as(KiteMakerMessage.CompletedWaitForGust({ gust })))
)

export class SaveKite extends Command.Service<SaveKite>()("color/SaveKite", {
  args: { svg: Schema.String, name: Schema.String },
  success: KiteMakerMessage,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return ({ svg, name }) =>
        svgCanvas(svg, config.imageSize).pipe(
          Effect.flatMap((canvas) =>
            saveToGallery(gallery, { pictureId: appPictureId(Game), name, image: galleryImage(canvas) })
          ),
          Effect.match({
            onSuccess: ({ droppedOldest }) => KiteMakerMessage.SucceededSaveKite({ droppedOldest }),
            onFailure: () => KiteMakerMessage.FailedSaveKite()
          })
        )
    })
  )
}

const PhaseOrder: ReadonlyArray<KitePhase> = ["shape", "decorate", "tail", "flying"]

const startModel: KiteMakerModel = {
  phase: "shape",
  shape: "diamond",
  panels: [],
  color: "red",
  pattern: "plain",
  bows: [],
  gust: 0,
  painted: null,
  finished: false,
  notice: null
}

const choiceButton = "justify-center min-h-0 px-[4px] py-[4px]"

export const KiteMakerPageNoDeps = Html.component({
  name: "KiteMakerPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: KiteMakerModel,
  message: KiteMakerMessage,
  events: KiteMakerEvents,
  restore: (model) =>
    model.phase === "flying"
      ? { ...model, phase: "tail" as const, gust: 0, finished: false, notice: null }
      : { ...model, painted: null }
}).make({
  init: ($) => $.set(startModel),
  update: {
    ClickedBack: ($) => $.emit(KiteMakerEvents.RequestedBack()),
    PickedShape: ($, { shape }) =>
      $.model.phase !== "shape"
        ? $.model
        : $.evolve({ phase: "decorate", shape, panels: blankPanels(shape), painted: null }).run(
            ...cueIf($.props.preferences.sound, "pop")
          ),
    PickedColor: ($, { color }) => $.evolve({ color }),
    PickedPattern: ($, { pattern }) => $.evolve({ pattern }),
    TappedPanel: ($, { index }) =>
      $.model.phase !== "decorate" || index < 0 || index >= $.model.panels.length
        ? $.model
        : $.evolve({
            panels: paintPanel($.model.panels, index, { color: $.model.color, pattern: $.model.pattern }),
            painted: index
          }).run(...cueIf($.props.preferences.sound, "pop")),
    ClickedTail: ($) =>
      $.model.phase !== "decorate" || !allPainted($.model.panels)
        ? $.model
        : $.evolve({ phase: "tail", painted: null }).run(...cueIf($.props.preferences.sound, "pop")),
    ClickedRepaint: ($) => ($.model.phase !== "tail" ? $.model : $.evolve({ phase: "decorate", painted: null })),
    PickedBow: ($, { bow }) =>
      $.model.phase !== "tail"
        ? $.model
        : $.evolve({ bows: addBow($.model.bows, bow) }).run(...cueIf($.props.preferences.sound, "blip")),
    ClickedRemoveBow: ($) => ($.model.phase !== "tail" ? $.model : $.evolve({ bows: removeBow($.model.bows) })),
    ClickedFly: ($) =>
      $.model.phase !== "tail" || !canFly($.model.panels, $.model.bows)
        ? $.model
        : $.evolve({ phase: "flying", gust: 0, finished: false }).run(
            ...cueIf($.props.preferences.sound, "pop"),
            WaitForGust.make({ gust: 1 })
          ),
    CompletedWaitForGust: ($, { gust }) => {
      if ($.model.phase !== "flying" || $.model.finished || gust !== $.model.gust + 1) {
        return $.model
      }
      if (!flightDone(gust)) {
        return $.evolve({ gust }).run(WaitForGust.make({ gust: gust + 1 }))
      }
      const svg = kiteSvg({ ...$.model, tail: true, gust }, config.imageSize)
      const name = textFor($.props.preferences.language).strings.apps[Game].name
      return $.evolve({ gust, finished: true, notice: null }).run(
        SaveKite.make({ svg, name }),
        ...cueIf($.props.preferences.sound, "fanfare"),
        Celebrate.make({})
      )
    },
    SucceededSaveKite: ($, { droppedOldest }) => {
      const text = textFor($.props.preferences.language)
      return $.evolve({ notice: droppedOldest ? text.strings.ui.galleryFull : strings(text).saved })
    },
    FailedSaveKite: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    ClickedAgain: ($) => $.set(startModel)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const tip =
      model.phase === "shape"
        ? s.tipShape
        : model.phase === "decorate"
          ? allPainted(model.panels)
            ? s.tipDecorated
            : s.tipDecorate
          : model.phase === "tail"
            ? model.bows.length === 0
              ? s.tipTail
              : s.tipFly
            : s.flying
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: tip, preferences: h.props.preferences }
          })
        )
    ]
    const panelLabel = (index: number): string => {
      const paint = model.panels[index] ?? null
      return paint === null
        ? fill(s.panelBlank, { number: index + 1 })
        : fill(s.panelPainted, { number: index + 1, color: s.colors[paint.color], pattern: s.patterns[paint.pattern] })
    }
    const kite = (prefix: string, tap: boolean, tail: boolean) =>
      KiteArt(h, {
        shape: model.shape,
        panels: model.panels,
        bows: model.bows,
        tail,
        gust: model.gust,
        prefix,
        tap: tap ? (index) => KiteMakerMessage.TappedPanel({ index }) : null,
        panelLabel,
        painted: model.painted
      })
    const shapePicker = h.div
      .key("shapes")
      .class("flex flex-wrap items-center justify-center content-center gap-[3cqw] size-full")
      .attrs({ role: "group", "aria-label": s.shapes })
      .children(
        KiteShapeIds.map((shape) =>
          h.button
            .key(shape)
            .class(
              button("plain", "flex-col gap-2"),
              "justify-center w-[clamp(110px,min(26cqw,40cqh),240px)] aspect-[4/5] min-h-0 p-3 rounded-4xl"
            )
            .attrs({ type: "button", "aria-label": s.shapeNames[shape] })
            .on("click", KiteMakerMessage.PickedShape({ shape }))
            .children(
              h.span.class("block w-full aspect-square").children(
                KiteArt(h, {
                  shape,
                  panels: blankPanels(shape),
                  bows: [],
                  tail: false,
                  gust: 0,
                  prefix: `pick-${shape}`,
                  tap: null,
                  panelLabel: () => "",
                  painted: null
                })
              ),
              h.span
                .class("font-display text-[clamp(0.95rem,2.6cqh,1.3rem)] leading-none")
                .children(s.shapeNames[shape])
            )
        )
      )
    const colorRow = h.div
      .key("colors")
      .class("flex flex-wrap justify-center gap-[clamp(4px,1.2cqw,10px)]")
      .attrs({ role: "group", "aria-label": s.colorsLabel })
      .children(
        KiteColorIds.map((color) =>
          h.button
            .key(color)
            .class(
              button("plain"),
              choiceButton,
              "size-[clamp(40px,min(8cqw,9cqh),62px)] rounded-full",
              model.color === color && "bg-sun -translate-y-1"
            )
            .attrs({ type: "button", "aria-label": s.colors[color], "aria-pressed": String(model.color === color) })
            .on("click", KiteMakerMessage.PickedColor({ color }))
            .children(Swatch(h, color, "plain", `color-${color}`))
        )
      )
    const patternRow = h.div
      .key("patterns")
      .class("flex flex-wrap justify-center gap-[clamp(4px,1.2cqw,10px)]")
      .attrs({ role: "group", "aria-label": s.patternsLabel })
      .children(
        KitePatternIds.map((pattern) =>
          h.button
            .key(pattern)
            .class(
              button("plain"),
              choiceButton,
              "size-[clamp(44px,min(9cqw,10cqh),68px)] rounded-2xl",
              model.pattern === pattern && "bg-sun -translate-y-1"
            )
            .attrs({
              type: "button",
              "aria-label": s.patterns[pattern],
              "aria-pressed": String(model.pattern === pattern)
            })
            .on("click", KiteMakerMessage.PickedPattern({ pattern }))
            .children(Swatch(h, model.color, pattern, `pattern-${pattern}`))
        )
      )
    const bowRow = h.div
      .key("bows")
      .class("flex flex-wrap items-center justify-center gap-[clamp(4px,1.2cqw,10px)]")
      .attrs({ role: "group", "aria-label": s.bowsLabel })
      .children(
        BowColorIds.map((bow) =>
          h.button
            .key(bow)
            .class(button("plain"), choiceButton, "size-[clamp(44px,min(9cqw,10cqh),68px)] rounded-2xl")
            .attrs({ type: "button", "aria-label": fill(s.addBow, { color: s.bowColors[bow] }) })
            .disabled(model.bows.length >= config.maxBows)
            .on("click", KiteMakerMessage.PickedBow({ bow }))
            .children(
              h.svg
                .class("size-full")
                .attrs({ viewBox: "-18 -14 36 28", "aria-hidden": "true" })
                .children(
                  h.path.attrs({
                    d: "M0 0l-14-9v18z M0 0l14-9v18z",
                    fill: BowInks[bow],
                    stroke: "currentColor",
                    "stroke-width": "2.5",
                    "stroke-linejoin": "round"
                  })
                )
            )
        ),
        h.button
          .key("remove")
          .class(
            button("plain"),
            choiceButton,
            "size-[clamp(44px,min(9cqw,10cqh),68px)] rounded-2xl disabled:opacity-40"
          )
          .attrs({ type: "button", "aria-label": s.removeBow, title: s.removeBow })
          .disabled(model.bows.length === 0)
          .on("click", KiteMakerMessage.ClickedRemoveBow())
          .children(Icon(h, "minus", "size-6"))
      )
    const workbench = <C extends View.Children<KiteMakerMessageType>>(tail: boolean, controls: C) =>
      h.div
        .key(`bench-${model.phase}`)
        .class("flex flex-col items-center justify-between gap-[1.5cqh] size-full py-[1cqh]")
        .children(
          h.div.class("relative flex-1 min-h-0 w-full").children(
            h.div
              .class("absolute inset-y-0 left-1/2 -translate-x-1/2 h-full max-w-full")
              .style({ aspectRatio: `200 / ${kiteHeight(tail, model.bows.length)}` })
              .attrs({ role: "group", "aria-label": s.yourKite })
              .children(kite(`bench-${model.phase}`, model.phase === "decorate", tail))
          ),
          controls
        )
    const stage =
      model.phase === "shape"
        ? [shapePicker]
        : model.phase === "decorate"
          ? [workbench(false, [colorRow, patternRow])]
          : model.phase === "tail"
            ? [workbench(true, [bowRow])]
            : [
                SkyScene(h, {
                  flight: flightAt(model.gust),
                  gustMs: config.gustMs,
                  label: s.flying,
                  kite: [
                    h.div
                      .class("w-full")
                      .style({ aspectRatio: `200 / ${kiteHeight(true, model.bows.length)}` })
                      .children(kite("sky", false, true))
                  ]
                }),
                model.finished &&
                  FinishCard(h, {
                    look: "spotlight",
                    title: s.finished,
                    detail: model.notice,
                    art: [
                      h.span
                        .key("kite")
                        .class("block w-24 motion-safe:animate-bounce narrow:w-20")
                        .style({ aspectRatio: `200 / ${kiteHeight(true, model.bows.length)}` })
                        .children(kite("finish", false, true))
                    ],
                    actions: [
                      PanelButton(h, {
                        icon: "play",
                        label: s.again,
                        message: KiteMakerMessage.ClickedAgain(),
                        tone: "primary",
                        big: true
                      }),
                      PanelButton(h, {
                        icon: "grid",
                        label: s.done,
                        message: KiteMakerMessage.ClickedBack(),
                        tone: "done",
                        big: true
                      })
                    ]
                  })
              ]
    const action =
      model.phase === "decorate"
        ? PanelButton(h, {
            icon: "check",
            label: s.toTail,
            message: KiteMakerMessage.ClickedTail(),
            tone: "done",
            big: true,
            glow: allPainted(model.panels),
            disabled: !allPainted(model.panels)
          })
        : model.phase === "tail"
          ? PanelButton(h, {
              icon: "kite",
              label: s.fly,
              message: KiteMakerMessage.ClickedFly(),
              tone: "done",
              big: true,
              glow: canFly(model.panels, model.bows),
              disabled: !canFly(model.panels, model.bows)
            })
          : null
    const back =
      model.phase === "tail"
        ? PanelButton(h, {
            icon: "brush",
            label: s.repaint,
            message: KiteMakerMessage.ClickedRepaint()
          })
        : null
    const progress =
      model.phase === "decorate"
        ? fill(s.paintedCount, { done: paintedCount(model.panels), total: model.panels.length })
        : null
    const step = PhaseOrder.indexOf(model.phase)
    const side = [
      Bubble(h, {
        key: `tip-${model.phase}-${model.phase === "decorate" && allPainted(model.panels) ? "ready" : "work"}`,
        tone: model.phase === "flying" ? "bg-mint" : "bg-butter",
        icon: "kite",
        children: [tip]
      }),
      progress !== null &&
        h.p.key("progress").class("m-0 font-display text-center text-[1.05rem] tall:text-[0.95rem]").children(progress),
      action !== null && h.div.key("action").class("flex").children(action),
      back !== null && h.div.key("back").class("flex").children(back),
      RoundDots(h, {
        look: "dots",
        done: model.finished ? PhaseOrder.length : step,
        total: PhaseOrder.length,
        label: fill(s.steps, { done: Math.min(PhaseOrder.length, step + 1), total: PhaseOrder.length })
      })
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const KiteMakerPage = KiteMakerPageNoDeps.pipe(Component.provide(Layer.mergeAll(SaveKite.layer, PlayCue.layer)))
