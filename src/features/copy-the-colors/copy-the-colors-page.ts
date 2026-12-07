import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { CrayonRow } from "../../components/game-kit/crayon-row.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { Unpainted } from "../../constants/basic-colors.ts"
import { CopyInks } from "../../constants/copy-the-colors.ts"
import { Preferences } from "../../domain/preferences.ts"
import { copyFits, isCopyDone, makeCopyRound, targetOf } from "../../engine/copy-the-colors.ts"
import type { CopyRound } from "../../engine/copy-the-colors.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { CopyArt } from "./components/copy-art.ts"
import { CopyTheColorsEvents, CopyTheColorsMessage, CopyTheColorsModel } from "./copy-the-colors-message.ts"

const Game = "copy-the-colors" as const
const config = AppConfig.copyTheColors
const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(CopyTheColorsMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = {
  painted: [],
  needCrayon: false,
  mistakes: 0,
  oops: 0,
  missed: null,
  solved: false,
  solvedLevel: null
} as const

const strings = (text: Text) => text.strings.games[Game]

const inkOf = (round: CopyRound, area: string): string => {
  const color = targetOf(round, area)
  return color === null ? Unpainted : CopyInks[color]
}

const areaLabel = (text: Text, area: string): string => {
  const parts: Readonly<Record<string, string>> = strings(text).areas
  return parts[area] ?? area
}

export const CopyTheColorsPageNoDeps = Html.component({
  name: "CopyTheColorsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: CopyTheColorsModel,
  message: CopyTheColorsMessage,
  events: CopyTheColorsEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) =>
    model.solved && !model.finished
      ? { ...model, ...freshRound, picked: null, bumped: false }
      : { ...model, missed: null, bumped: false }
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      ...freshRound,
      seed: 0,
      round: 0,
      picked: null,
      finished: false,
      ageOpen: false,
      bumped: false
    }).run(rollSeed(CopyTheColorsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, picked: null, seed }),
    ClickedBack: ($) => $.emit(CopyTheColorsEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...freshRound,
        ...session,
        seed: nextSeed($.model.seed),
        round: 0,
        picked: null,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    PickedCrayon: ($, { color }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      return $.evolve({ picked: color, needCrayon: false, missed: null }).run(
        ...cueIf($.props.preferences.sound, "blip")
      )
    },
    TappedArea: ($, { area }) => {
      if ($.model.solved || $.model.finished || $.model.painted.includes(area)) {
        return $.model
      }
      if ($.model.picked === null) {
        return $.evolve({ needCrayon: true })
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeCopyRound(level, $.model.seed, $.model.round)
      if (!round.open.includes(area)) {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (!copyFits(round, area, $.model.picked)) {
        return $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: area }).run(
          ...cueIf(sound, "blip")
        )
      }
      const painted = [...$.model.painted, area]
      if (!isCopyDone(round, painted)) {
        return $.evolve({ painted, missed: null, needCrayon: false }).run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        painted,
        missed: null,
        solved: true,
        solvedLevel: level,
        ...played.session,
        round: next,
        finished,
        bumped: up
      })
      const cued = step.run(...markLevelUp(Game, played), ...cueIf(sound, finished || up ? "fanfare" : "pop"))
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round: next }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) =>
      round !== $.model.round || $.model.finished || !$.model.solved
        ? $.model
        : $.evolve({ ...freshRound, picked: null, bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), picked: null, round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const shown = model.solved ? model.round - 1 : model.round
    const round = makeCopyRound(model.solvedLevel ?? level, model.seed, shown)
    const waiting = (area: string) => round.open.includes(area) && !model.painted.includes(area)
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
        toggle: CopyTheColorsMessage.ToggledAge(),
        pick: (band) => CopyTheColorsMessage.PickedAge({ band })
      })
    ]
    const example = () =>
      CopyArt(h, {
        picture: round.picture,
        ink: (area) => inkOf(round, area),
        open: () => false,
        missed: model.missed,
        oops: model.oops,
        tap: null,
        label: (area) => areaLabel(text, area)
      })
    const stage = loading
      ? []
      : [
          h.div
            .key(`copy-${model.seed}-${shown}`)
            .class("flex flex-col items-center justify-center gap-[3cqh] size-full py-[1.5cqh]")
            .children(
              h.div.class("flex-1 min-h-0 w-full grid place-items-center @container-size").children(
                h.div
                  .key("pair")
                  .class(
                    "flex items-center justify-center gap-[3cqw] w-full h-full min-h-0 tall:flex-col tall:items-center"
                  )
                  .children(
                    h.figure
                      .key("example")
                      .class(
                        "flex flex-col items-center gap-1 m-0 flex-none w-[min(26cqw,40cqh)] tall:w-[min(42cqw,26cqh)]"
                      )
                      .children(
                        h.div
                          .class("w-full p-[1cqh] border-3 border-ink rounded-4xl bg-card shadow-hard-3")
                          .attrs({ role: "img", "aria-label": s.example })
                          .children(example()),
                        h.figcaption
                          .class("inline-flex items-center gap-1.5 font-display text-[1.1rem]")
                          .children(Icon(h, "eye", "size-5"), s.look)
                      ),
                    h.div
                      .key("copy")
                      .class(
                        "w-[min(62cqw,120cqh)] p-[1.5cqh] border-3 border-ink rounded-5xl bg-meadow shadow-hard-5 tall:w-[min(100cqw,76cqh)]",
                        model.solved && "motion-safe:animate-bounce"
                      )
                      .attrs({ role: "group", "aria-label": model.solved ? s.solved : s.copy })
                      .children(
                        CopyArt(h, {
                          picture: round.picture,
                          ink: (area) => (waiting(area) ? Unpainted : inkOf(round, area)),
                          open: waiting,
                          missed: model.missed,
                          oops: model.oops,
                          tap:
                            model.solved || model.finished ? null : (area) => CopyTheColorsMessage.TappedArea({ area }),
                          label: (area) => areaLabel(text, area)
                        })
                      )
                  )
              ),
              CrayonRow(h, {
                label: s.crayons,
                choices: round.crayons.map((color) => ({
                  id: color,
                  ink: CopyInks[color],
                  label: s.colors[color]
                })),
                picked: model.picked,
                missed: null,
                disabled: model.solved || model.finished,
                pick: (color) => CopyTheColorsMessage.PickedCrayon({ color })
              })
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [h.span.key("art").class("block w-48 motion-safe:animate-bounce narrow:w-36").children(example())],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: CopyTheColorsMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: CopyTheColorsMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : model.needCrayon
          ? Bubble(h, { key: "crayon", tone: "bg-baby", icon: "hand", children: [s.pickCrayon] })
          : Bubble(h, { key: "tip", tone: "bg-butter", icon: "eye", children: [s.tip] })
    const side = [
      bubble,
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

export const CopyTheColorsPage = CopyTheColorsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
