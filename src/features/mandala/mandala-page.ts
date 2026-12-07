import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { galleryImage, saveToGallery } from "../../commands/save-artwork.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { CrayonRow } from "../../components/game-kit/crayon-row.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../config.ts"
import { Ink } from "../../constants/brand.ts"
import { MandalaColorIds, MandalaInks, MandalaPaper } from "../../constants/mandala.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { filledCount, fillsFor, isMandalaDone, makeMandala, mandalaSvg, paintArea } from "../../engine/mandala.ts"
import type { Mandala } from "../../engine/mandala.ts"
import { nextSeed } from "../../engine/random.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { svgCanvas } from "../../platform/images.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { titleFit } from "../../styles/ui.ts"
import { MandalaArt } from "./components/mandala-art.ts"
import { MandalaEvents, MandalaMessage, MandalaModel } from "./mandala-message.ts"

const Game = "mandala" as const
const config = AppConfig.mandala
const ladder = config.ladder

export class FinishMandala extends Command.Service<FinishMandala>()("color/FinishMandala", {
  args: { svg: Schema.String, name: Schema.String },
  success: MandalaMessage,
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
            onSuccess: ({ droppedOldest }) => MandalaMessage.SucceededFinishMandala({ droppedOldest }),
            onFailure: () => MandalaMessage.FailedFinishMandala()
          })
        )
    })
  )
}

export const WaitForReveal = Command.make(
  "WaitForReveal",
  { mode: "switch", args: { seed: Schema.Number } },
  ({ seed }) =>
    Effect.sleep(Duration.millis(config.revealMs)).pipe(Effect.as(MandalaMessage.CompletedWaitForReveal({ seed })))
)

const strings = (text: Text) => text.strings.games[Game]

const inkOf = (fills: ReadonlyArray<string | null>) => (area: number) => {
  const color = MandalaColorIds.find((id) => id === fills[area])
  return color === undefined ? MandalaPaper.blank : MandalaInks[color]
}

const fresh = {
  fills: [],
  painted: null,
  strokes: 0,
  finished: false,
  solvedLevel: null,
  cardOpen: false,
  notice: null
} as const

const svgOf = (mandala: Mandala, fills: ReadonlyArray<string | null>): string =>
  mandalaSvg(mandala, inkOf(fills), Ink, MandalaPaper.backdrop, config.imageSize)

export const MandalaPageNoDeps = Html.component({
  name: "MandalaPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: MandalaModel,
  message: MandalaMessage,
  events: MandalaEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, painted: null, bumped: false, cardOpen: model.cardOpen || model.finished })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      ...fresh,
      seed: 0,
      picked: MandalaColorIds[0],
      ageOpen: false,
      bumped: false
    }).run(rollSeed(MandalaMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...fresh, seed }),
    ClickedBack: ($) => $.emit(MandalaEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...fresh,
        ...session,
        seed: nextSeed($.model.seed),
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    PickedCrayon: ($, { color }) => {
      const picked = MandalaColorIds.find((id) => id === color)
      if (picked === undefined || $.model.finished) {
        return $.model
      }
      return $.evolve({ picked }).run(...cueIf($.props.preferences.sound, "blip"))
    },
    TappedArea: ($, { area }) => {
      if ($.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const mandala = makeMandala(level, $.model.seed)
      if (area < 0 || area >= mandala.areas.length) {
        return $.model
      }
      const fills = paintArea(mandala, $.model.fills, area, $.model.picked)
      const strokes = $.model.strokes + 1
      const painted = { area, count: strokes }
      const sound = $.props.preferences.sound
      if (!isMandalaDone(fills)) {
        return $.evolve({ fills, painted, strokes }).run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, "clean", ladder)
      const name = textFor($.props.preferences.language).strings.apps[Game].name
      return $.evolve({
        fills,
        painted,
        strokes,
        finished: true,
        solvedLevel: level,
        notice: null,
        ...played.session,
        bumped: played.move === "up"
      }).run(
        FinishMandala.make({ svg: svgOf(mandala, fills), name }),
        WaitForReveal.make({ seed: $.model.seed }),
        Celebrate.make({}),
        ...markLevelUp(Game, played),
        ...cueIf(sound, "fanfare")
      )
    },
    SucceededFinishMandala: ($, { droppedOldest }) => {
      const s = textFor($.props.preferences.language).strings
      return $.evolve({
        notice: droppedOldest ? s.ui.galleryFull : strings(textFor($.props.preferences.language)).saved
      })
    },
    FailedFinishMandala: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    CompletedWaitForReveal: ($, { seed }) =>
      seed === $.model.seed && $.model.finished ? $.evolve({ cardOpen: true }) : $.model,
    ClickedNewMandala: ($) => $.evolve({ ...fresh, seed: nextSeed($.model.seed), bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const mandala = makeMandala(model.solvedLevel ?? level, model.seed)
    const fills = fillsFor(mandala, model.fills)
    const filled = filledCount(fills)
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: s.intro, preferences: h.props.preferences }
          })
        ),
      LevelMeter(h, { look: "badge", level, label: fill(s.level, { level }), bumped: model.bumped }),
      AgeChip(h, {
        variant: "menu",
        look: "row",
        band: sessionBand(model, saved, ladder),
        open: model.ageOpen,
        label: s.age,
        groupLabel: s.pickAge,
        bandLabel: (band) => fill(s.ageBand, { band }),
        toggle: MandalaMessage.ToggledAge(),
        pick: (band) => MandalaMessage.PickedAge({ band })
      })
    ]
    const art = (spin: boolean, tap: boolean) =>
      h.div
        .class(
          "size-full rounded-full",
          spin && "motion-safe:animate-[spin_9s_linear_infinite] drop-shadow-[0_0_18px_rgba(255,200,61,0.9)]"
        )
        .children(
          MandalaArt(h, {
            mandala,
            ink: inkOf(fills),
            painted: tap ? model.painted : null,
            tap: tap ? (area) => MandalaMessage.TappedArea({ area }) : null,
            label: (area) => fill(s.area, { number: area + 1 })
          })
        )
    const stage = loading
      ? []
      : [
          h.div
            .key(`mandala-${model.seed}-${model.solvedLevel ?? level}`)
            .class("flex flex-col items-center justify-between gap-[3cqh] size-full py-[2cqh]")
            .children(
              h.div.class("flex-1 min-h-0 w-full grid place-items-center @container-size").children(
                h.div
                  .key("board")
                  .class(
                    "grid place-items-center w-[min(100cqw,100cqh)] aspect-square p-[2.5cqh] border-3 border-ink rounded-5xl bg-cream shadow-hard-5"
                  )
                  .attrs({ role: "group", "aria-label": model.finished ? s.finished : s.board })
                  .children(art(model.finished, !model.finished))
              ),
              CrayonRow(h, {
                label: s.crayons,
                choices: MandalaColorIds.map((color) => ({
                  id: color,
                  ink: MandalaInks[color],
                  label: s.colors[color]
                })),
                picked: model.picked,
                missed: null,
                disabled: model.finished,
                pick: (color) => MandalaMessage.PickedCrayon({ color })
              })
            ),
          model.cardOpen &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              detail: model.notice,
              levelUp: model.bumped ? s.levelUp : null,
              art: [h.span.key("mandala").class("block size-44 narrow:size-32").children(art(true, false))],
              actions: [
                PanelButton(h, {
                  icon: "kaleidoscope",
                  label: s.again,
                  message: MandalaMessage.ClickedNewMandala(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: MandalaMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.finished
      ? Bubble(h, { key: "finished", tone: "bg-mint", icon: "sparkle", children: [s.reveal] })
      : filled === 0
        ? Bubble(h, { key: "tip", tone: "bg-butter", icon: "hand", children: [s.tip] })
        : Bubble(h, { key: "more", tone: "bg-baby", icon: "kaleidoscope", children: [s.keepGoing] })
    const side = [
      bubble,
      RoundDots(h, {
        look: "dots",
        done: filled,
        total: mandala.areas.length,
        label: fill(s.parts, { done: filled, total: mandala.areas.length })
      }),
      h.div
        .key("actions")
        .class("flex")
        .children(
          PanelButton(h, {
            icon: "shuffle",
            label: s.newPattern,
            message: MandalaMessage.ClickedNewMandala(),
            disabled: model.finished
          })
        )
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const MandalaPage = MandalaPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(FinishMandala.layer, PlayCue.layer, GameProgressLayer))
)
