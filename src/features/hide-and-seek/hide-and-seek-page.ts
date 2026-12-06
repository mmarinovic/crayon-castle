import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { BasicInks } from "../../constants/basic-colors.ts"
import { CoverTops, HideScene, TallHideScene } from "../../constants/hide-and-seek.ts"
import type { HideSceneShape } from "../../constants/hide-and-seek.ts"
import { Preferences } from "../../domain/preferences.ts"
import { isSeekDone, makeHideRound, spotHides } from "../../engine/hide-and-seek.ts"
import type { HideSpot, SpotPlace } from "../../engine/hide-and-seek.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit, ui } from "../../styles/ui.ts"
import { BackdropArt, CoverArt, CritterBody, CritterFace } from "./components/hide-art.ts"

const Game = "hide-and-seek" as const
const config = AppConfig.hideAndSeek
const ladder = config.ladder

export const HideAndSeekMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedSpot: { spot: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type HideAndSeekMessage = typeof HideAndSeekMessage.Type

export const HideAndSeekEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const HideAndSeekModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  dealt: Schema.NullOr(Schema.Number),
  found: Schema.Array(Schema.Number),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type HideAndSeekModel = typeof HideAndSeekModel.Type

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(HideAndSeekMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { found: [], mistakes: 0, oops: 0, missed: null, solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games[Game]

const coverHeight = (place: SpotPlace): number => place.size * HideScene.coverHeight

const coverTop = (spot: HideSpot, place: SpotPlace): number =>
  place.y - coverHeight(place) * (1 - CoverTops[spot.cover])

const critterWidth = (place: SpotPlace): number => place.size * HideScene.critterWidth

export const HideAndSeekPageNoDeps = Html.component({
  name: "HideAndSeekPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: HideAndSeekModel,
  message: HideAndSeekMessage,
  events: HideAndSeekEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, missed: null, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(HideAndSeekMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(HideAndSeekEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...freshRound,
        ...session,
        seed: nextSeed($.model.seed),
        round: 0,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    TappedSpot: ($, { spot }) => {
      if ($.model.solved || $.model.finished || $.model.found.includes(spot)) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const round = makeHideRound(sessionLevel($.model, saved, ladder), $.model.seed)
      const sound = $.props.preferences.sound
      if (!spotHides(round, $.model.found, spot)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: spot })
        return step.run(...cueIf(sound, "blip"))
      }
      const found = [...$.model.found, spot]
      if (!isSeekDone(round, found)) {
        return $.evolve({ found, missed: null }).run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        ...played.session,
        dealt: sessionLevel($.model, saved, ladder),
        found,
        missed: null,
        solved: true,
        round: next,
        finished,
        bumped: up
      }).run(...markLevelUp(Game, played), ...cueIf(sound, finished || up ? "fanfare" : "pop"))
      return finished ? step.run(Celebrate.make({})) : step.run(WaitBeforeNextRound.make({ round: next }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) =>
      round !== $.model.round || $.model.finished || !$.model.solved
        ? $.model
        : $.evolve({ ...freshRound, seed: nextSeed($.model.seed), bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const dealt = model.dealt ?? level
    const round = makeHideRound(dealt, model.seed)
    const askText = plural(text, s.ask, round.critters)
    const hiders = round.spots.filter((spot) => spot.critter !== null)
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: askText, preferences: h.props.preferences }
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
        toggle: HideAndSeekMessage.ToggledAge(),
        pick: (band) => HideAndSeekMessage.PickedAge({ band })
      })
    ]
    const spotArt = (spot: HideSpot, place: SpotPlace) => {
      const found = model.found.includes(spot.id)
      const width = critterWidth(place)
      const height = width * HideScene.critterHeight
      const scale = width / 100
      const left = place.x - width / 2 + (spot.critter?.shift ?? 0) * place.size * 0.4
      const top = coverTop(spot, place)
      const peek = spot.critter === null ? 0 : found ? 0.9 : spot.critter.peek
      const critter =
        spot.critter === null
          ? null
          : h.g
              .key(found ? "out" : "hiding")
              .class(found && "motion-safe:animate-bounce [transform-box:fill-box]")
              .children(
                h.g
                  .attr(
                    "transform",
                    `translate(${left.toFixed(2)} ${(top - peek * height).toFixed(2)}) scale(${scale.toFixed(3)})`
                  )
                  .children(CritterBody(h, BasicInks[spot.critter.color]))
              )
      const cover = h.g
        .key("cover")
        .attr(
          "transform",
          `translate(${(place.x - place.size / 2).toFixed(2)} ${(place.y - coverHeight(place)).toFixed(2)}) scale(${(place.size / 100).toFixed(3)})`
        )
        .children(CoverArt(h, spot.cover))
      const reach = height * 0.6
      return h.g
        .key(`spot-${spot.id}-${model.missed === spot.id ? model.oops : 0}`)
        .class(
          "cursor-pointer outline-none [transform-box:fill-box] [transform-origin:center]",
          model.missed === spot.id && "motion-safe:animate-swirl"
        )
        .attrs({
          role: "button",
          tabindex: "0",
          "aria-label": fill(s.spot, { cover: s.covers[spot.cover], number: spot.id + 1 })
        })
        .on("click", HideAndSeekMessage.TappedSpot({ spot: spot.id }))
        .children(
          h.rect.key("reach").attrs({
            x: (place.x - place.size / 2).toFixed(2),
            y: (top - reach).toFixed(2),
            width: place.size.toFixed(2),
            height: (place.y - top + reach).toFixed(2),
            fill: "transparent"
          }),
          found ? null : critter,
          cover,
          found ? critter : null
        )
    }
    const sceneFrame = (scene: HideSceneShape, shape: string, shown: string, placeOf: (spot: HideSpot) => SpotPlace) =>
      h.div
        .key(`frame-${shape}`)
        .class("w-full max-h-full overflow-hidden border-3 border-ink rounded-4xl shadow-hard-5", shown)
        .style({
          aspectRatio: `${scene.width} / ${scene.height}`,
          width: `min(100%, ${(96 * scene.width) / scene.height}cqh)`
        })
        .children(
          h.svg
            .class("block size-full")
            .attrs({
              viewBox: `0 0 ${scene.width} ${scene.height}`,
              role: "group",
              "aria-label": s.scene
            })
            .children(BackdropArt(h, round.backdrop, scene), ...round.spots.map((spot) => spotArt(spot, placeOf(spot))))
        )
    const stage = loading
      ? []
      : [
          h.div
            .key(`scene-${model.seed}`)
            .class("flex flex-col items-center justify-center gap-[2cqh] size-full py-[1cqh]")
            .children(
              sceneFrame(HideScene, "wide", "tall:hidden", (spot) => spot),
              sceneFrame(TallHideScene, "tall", "hidden tall:block", (spot) => spot.tall)
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: hiders.slice(0, 3).map((spot) =>
                h.span
                  .key(String(spot.id))
                  .class("block size-14 motion-safe:animate-bounce narrow:size-11")
                  .children(CritterFace(h, BasicInks[spot.critter?.color ?? "blue"], false))
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: HideAndSeekMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: HideAndSeekMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const tally = h.div
      .key("tally")
      .class(`flex flex-wrap items-center justify-center gap-1.5 px-2 py-1.5 ${ui.strip}`)
      .attrs({ role: "img", "aria-label": fill(s.found, { found: model.found.length, total: round.critters }) })
      .children(
        hiders.map((spot) =>
          h.span
            .key(`face-${spot.id}`)
            .class("block size-10 tall:size-8", model.found.includes(spot.id) && "motion-safe:animate-swirl")
            .children(CritterFace(h, BasicInks[spot.critter?.color ?? "blue"], !model.found.includes(spot.id)))
        )
      )
    const lastFound = model.found.length > 0 && model.missed === null
    const bubble = model.solved
      ? Bubble(h, {
          key: "solved",
          tone: "bg-mint",
          icon: "sticker",
          children: [model.bumped ? `${s.solved} ${s.levelUp}` : s.solved]
        })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : lastFound
          ? Bubble(h, { key: `got-${model.found.length}`, tone: "bg-mint", icon: "peek", children: [s.gotOne] })
          : Bubble(h, { key: `ask-${model.seed}`, tone: "bg-butter", icon: "peek", children: [askText] })
    const side = [
      bubble,
      tally,
      RoundDots(h, {
        look: "checks",
        done: model.round,
        total: config.roundsPerSession,
        label: fill(s.rounds, { done: model.round, total: config.roundsPerSession })
      })
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const HideAndSeekPage = HideAndSeekPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
