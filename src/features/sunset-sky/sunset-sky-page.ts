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
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../config.ts"
import { SunsetColorIds, SunsetInks, SunsetTrims } from "../../constants/sunset-sky.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { bandsFor, isSkyDone, makeSunset, paintBand, sunsetSvg } from "../../engine/sunset-sky.ts"
import type { Sunset } from "../../engine/sunset-sky.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import type { FinishedRound } from "../../engine/level-session.ts"
import { svgCanvas } from "../../platform/images.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { titleFit } from "../../styles/ui.ts"
import { PaintPots } from "./components/paint-pots.ts"
import { SkyBoard } from "./components/sky-board.ts"
import { BandDropIds, PaintDragIds, SunsetSkyEvents, SunsetSkyMessage, SunsetSkyModel } from "./sunset-sky-message.ts"
import type { SunsetSkyModel as Model } from "./sunset-sky-message.ts"

const Game = "sunset-sky" as const
const config = AppConfig.sunsetSky
const ladder = config.ladder

export class FinishSunset extends Command.Service<FinishSunset>()("color/FinishSunset", {
  args: { svg: Schema.String, name: Schema.String },
  success: SunsetSkyMessage,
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
            onSuccess: ({ droppedOldest }) => SunsetSkyMessage.SucceededFinishSunset({ droppedOldest }),
            onFailure: () => SunsetSkyMessage.FailedFinishSunset()
          })
        )
    })
  )
}

export const WaitForReveal = Command.make(
  "WaitForReveal",
  { mode: "switch", args: { seed: Schema.Number } },
  ({ seed }) =>
    Effect.sleep(Duration.millis(config.revealMs)).pipe(Effect.as(SunsetSkyMessage.CompletedWaitForReveal({ seed })))
)

const strings = (text: Text) => text.strings.games[Game]

const inksOf = (sunset: Sunset, fills: ReadonlyArray<string | null>): ReadonlyArray<string | null> =>
  bandsFor(sunset, fills).map((color) => {
    const known = SunsetColorIds.find((id) => id === color)
    return known === undefined ? null : SunsetInks[known]
  })

const fresh = {
  fills: [],
  picked: null,
  needPaint: false,
  painted: null,
  strokes: 0,
  finished: false,
  solvedLevel: null,
  cardOpen: false,
  notice: null
} as const

interface Painting {
  readonly fields: Partial<Model>
  readonly finish: { readonly svg: string; readonly round: FinishedRound } | null
}

const paintOn = (model: Model, marks: ReadonlyArray<ProgressMark>, band: number, color: string | null): Painting => {
  if (model.finished) {
    return { fields: {}, finish: null }
  }
  if (color === null) {
    return { fields: { needPaint: true }, finish: null }
  }
  const level = sessionLevel(model, marks, ladder)
  const sunset = makeSunset(level, model.seed)
  if (band < 0 || band >= sunset.bands) {
    return { fields: {}, finish: null }
  }
  const fills = paintBand(sunset, model.fills, band, color)
  const strokes = model.strokes + 1
  const painted = { band, count: strokes }
  if (!isSkyDone(sunset, fills)) {
    return { fields: { fills, strokes, painted, needPaint: false }, finish: null }
  }
  const round = finishRound(model, marks, "clean", ladder)
  return {
    fields: {
      fills,
      strokes,
      painted,
      needPaint: false,
      finished: true,
      solvedLevel: level,
      notice: null,
      ...round.session,
      bumped: round.move === "up"
    },
    finish: { svg: svgOf(sunset, fills), round }
  }
}

const svgOf = (sunset: Sunset, fills: ReadonlyArray<string | null>): string =>
  sunsetSvg(sunset, inksOf(sunset, fills), SunsetTrims, config.imageSize)

const commandsFor = (model: Model, painting: Painting, preferences: Preferences) => {
  if (painting.finish === null) {
    return cueIf(preferences.sound, painting.fields.fills === undefined ? null : "pop")
  }
  const name = textFor(preferences.language).strings.apps[Game].name
  return [
    FinishSunset.make({ svg: painting.finish.svg, name }),
    WaitForReveal.make({ seed: model.seed }),
    Celebrate.make({}),
    ...markLevelUp(Game, painting.finish.round),
    ...cueIf(preferences.sound, "fanfare")
  ]
}

export const SunsetSkyPageNoDeps = Html.component({
  name: "SunsetSkyPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: SunsetSkyModel,
  message: SunsetSkyMessage,
  events: SunsetSkyEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, painted: null, bumped: false, cardOpen: model.cardOpen || model.finished })
}).make({
  init: ($) =>
    $.set({ ...newLevelSession, ...fresh, seed: 0, ageOpen: false, bumped: false }).run(
      rollSeed(SunsetSkyMessage.CompletedRollSeed)
    ),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...fresh, seed }),
    ClickedBack: ($) => $.emit(SunsetSkyEvents.RequestedBack()),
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
    PickedPaint: ($, { color }) =>
      $.model.finished
        ? $.model
        : $.evolve({ picked: color, needPaint: false }).run(...cueIf($.props.preferences.sound, "blip")),
    TappedBand: ($, { band }) => {
      const painting = paintOn($.model, savedMarks($.queries.progress), band, $.model.picked)
      return $.evolve(painting.fields).run(...commandsFor($.model, painting, $.props.preferences))
    },
    DroppedPaint: ($, { item, target }) => {
      const band = BandDropIds.parse(target)
      const color = SunsetColorIds[PaintDragIds.parse(item) ?? -1]
      if (band === null || color === undefined) {
        return $.model
      }
      const painting = paintOn($.model, savedMarks($.queries.progress), band, color)
      return $.evolve({ ...painting.fields, picked: color }).run(...commandsFor($.model, painting, $.props.preferences))
    },
    SucceededFinishSunset: ($, { droppedOldest }) => {
      const text = textFor($.props.preferences.language)
      return $.evolve({ notice: droppedOldest ? text.strings.ui.galleryFull : strings(text).saved })
    },
    FailedFinishSunset: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    CompletedWaitForReveal: ($, { seed }) =>
      seed === $.model.seed && $.model.finished ? $.evolve({ cardOpen: true }) : $.model,
    ClickedNewSky: ($) => $.evolve({ ...fresh, seed: nextSeed($.model.seed), bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const sunset = makeSunset(model.solvedLevel ?? level, model.seed)
    const inks = inksOf(sunset, model.fills)
    const filled = inks.filter((ink) => ink !== null).length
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
        toggle: SunsetSkyMessage.ToggledAge(),
        pick: (band) => SunsetSkyMessage.PickedAge({ band })
      })
    ]
    const sky = (revealed: boolean, live: boolean) =>
      SkyBoard(h, {
        sunset,
        inks,
        painted: live ? model.painted : null,
        revealed,
        tap: live ? (band) => SunsetSkyMessage.TappedBand({ band }) : null,
        label: (band) => fill(s.band, { number: band + 1 }),
        emptyLabel: s.empty
      })
    const stage = loading
      ? []
      : [
          h.div
            .key(`sky-${model.seed}-${model.solvedLevel ?? level}`)
            .class("flex flex-col items-center justify-center gap-[3cqh] size-full py-[2cqh]")
            .children(
              h.div.class("flex-1 min-h-0 w-full grid place-items-center @container-size").children(
                h.div
                  .key("frame")
                  .class(
                    "w-[min(100cqw,146cqh)] aspect-[3/2] overflow-hidden border-3 border-ink rounded-5xl shadow-hard-5"
                  )
                  .attrs({ role: "group", "aria-label": model.finished ? s.finished : s.sky })
                  .children(sky(model.finished, !model.finished))
              ),
              PaintPots(h, {
                label: s.paints,
                picked: model.picked,
                disabled: model.finished,
                name: (color) => s.colors[color],
                pick: (color) => SunsetSkyMessage.PickedPaint({ color })
              })
            ),
          model.cardOpen &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              detail: model.notice,
              levelUp: model.bumped ? s.levelUp : null,
              art: [
                h.span
                  .key("postcard")
                  .class(
                    "block w-56 aspect-[3/2] overflow-hidden border-3 border-ink rounded-3xl shadow-hard-3 narrow:w-44"
                  )
                  .children(sky(true, false))
              ],
              actions: [
                PanelButton(h, {
                  icon: "sunny",
                  label: s.again,
                  message: SunsetSkyMessage.ClickedNewSky(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: SunsetSkyMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.finished
      ? Bubble(h, { key: "finished", tone: "bg-mint", icon: "sparkle", children: [s.reveal] })
      : model.needPaint
        ? Bubble(h, { key: "paint", tone: "bg-baby", icon: "hand", children: [s.pickPaint] })
        : filled === 0
          ? Bubble(h, { key: "tip", tone: "bg-butter", icon: "hand", children: [s.tip] })
          : Bubble(h, { key: "more", tone: "bg-blush", icon: "sunny", children: [s.keepGoing] })
    const side = [
      bubble,
      RoundDots(h, {
        look: "dots",
        done: filled,
        total: sunset.bands,
        label: fill(s.bands, { done: filled, total: sunset.bands })
      }),
      h.div
        .key("actions")
        .class("flex")
        .children(
          PanelButton(h, {
            icon: "shuffle",
            label: s.newSky,
            message: SunsetSkyMessage.ClickedNewSky(),
            disabled: model.finished
          })
        )
    ]
    return PanelLayout(h, {
      header,
      stage,
      side,
      onDrop: ({ item, target }) => SunsetSkyMessage.DroppedPaint({ item, target })
    })
  }
})

export const SunsetSkyPage = SunsetSkyPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(FinishSunset.layer, PlayCue.layer, GameProgressLayer))
)
