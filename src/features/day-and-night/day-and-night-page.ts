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
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { Ink } from "../../constants/brand.ts"
import { DayNightInks, DayNightCrayonIds, PhaseIds } from "../../constants/day-and-night.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import type { NightPart, Phase } from "../../constants/day-and-night.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  crayonOf,
  dayNightSvg,
  fitsPhase,
  isOpenPart,
  isPhaseDone,
  makeDayNight,
  paintPart
} from "../../engine/day-and-night.ts"
import type { DayNightRound, PartFill } from "../../engine/day-and-night.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { svgCanvas } from "../../platform/images.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { titleFit } from "../../styles/ui.ts"
import { NightScene } from "./components/night-scene.ts"
import { DayAndNightEvents, DayAndNightMessage, DayAndNightModel } from "./day-and-night-message.ts"

const Game = "day-and-night" as const
const config = AppConfig.dayAndNight
const ladder = config.ladder

export class SaveDayNight extends Command.Service<SaveDayNight>()("color/SaveDayNight", {
  args: { svg: Schema.String, name: Schema.String },
  success: DayAndNightMessage,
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
            onSuccess: ({ droppedOldest }) => DayAndNightMessage.SucceededSaveDayNight({ droppedOldest }),
            onFailure: () => DayAndNightMessage.FailedSaveDayNight()
          })
        )
    })
  )
}

export const WaitForNightfall = Command.make(
  "WaitForNightfall",
  { mode: "switch", args: { seed: Schema.Number } },
  ({ seed }) =>
    Effect.sleep(Duration.millis(config.nightfallMs)).pipe(
      Effect.as(DayAndNightMessage.CompletedWaitForNightfall({ seed }))
    )
)

const strings = (text: Text) => text.strings.games[Game]

const freshRound = {
  phase: "day",
  day: [],
  night: [],
  picked: null,
  needCrayon: false,
  setting: false,
  mistakes: 0,
  oops: 0,
  missed: null,
  finished: false,
  solvedLevel: null,
  notice: null
} as const

const crayonName = (text: Text, color: string): string =>
  strings(text).colors[DayNightCrayonIds.find((id) => id === color) ?? "sky"]

const Scene = <M>(
  h: Html.H<M>,
  options: {
    readonly round: DayNightRound
    readonly phase: Phase
    readonly fills: ReadonlyArray<PartFill>
    readonly setting: boolean
    readonly tap: ((part: NightPart) => M) | null
    readonly text: Text
  }
) =>
  NightScene(h, {
    phase: options.phase,
    crayon: (part) => crayonOf(options.round, options.phase, options.fills, part),
    open: (part) => isOpenPart(options.round, part),
    setting: options.setting,
    tap: options.tap,
    label: (part) => strings(options.text).parts[part]
  })

export const DayAndNightPageNoDeps = Html.component({
  name: "DayAndNightPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: DayAndNightModel,
  message: DayAndNightMessage,
  events: DayAndNightEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) =>
    model.setting
      ? {
          ...model,
          missed: null,
          bumped: false,
          phase: "night" as const,
          setting: false,
          picked: null,
          needCrayon: false
        }
      : { ...model, missed: null, bumped: false }
}).make({
  init: ($) =>
    $.set({ ...newLevelSession, ...freshRound, seed: 0, ageOpen: false, bumped: false }).run(
      rollSeed(DayAndNightMessage.CompletedRollSeed)
    ),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(DayAndNightEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...freshRound,
        ...session,
        seed: nextSeed($.model.seed),
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    PickedCrayon: ($, { color }) => {
      if ($.model.finished || $.model.setting) {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (!fitsPhase($.model.phase, color)) {
        return $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: color }).run(
          ...cueIf(sound, "blip")
        )
      }
      return $.evolve({ picked: color, needCrayon: false, missed: null }).run(...cueIf(sound, "blip"))
    },
    TappedPart: ($, { part }) => {
      if ($.model.finished || $.model.setting) {
        return $.model
      }
      if ($.model.picked === null) {
        return $.evolve({ needCrayon: true, missed: null })
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeDayNight(level, $.model.seed)
      if (!isOpenPart(round, part)) {
        return $.model
      }
      const sound = $.props.preferences.sound
      const phase = $.model.phase
      const fills = paintPart($.model[phase], part, $.model.picked)
      if (!isPhaseDone(round, fills)) {
        const painted = phase === "day" ? { day: fills } : { night: fills }
        return $.evolve({ ...painted, missed: null }).run(...cueIf(sound, "pop"))
      }
      if (phase === "day") {
        return $.evolve({ day: fills, missed: null, setting: true }).run(
          WaitForNightfall.make({ seed: $.model.seed }),
          ...cueIf(sound, "pop")
        )
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const name = textFor($.props.preferences.language).strings.apps[Game].name
      const svg = dayNightSvg(round, { day: $.model.day, night: fills }, Ink, config.imageSize)
      return $.evolve({
        night: fills,
        missed: null,
        finished: true,
        solvedLevel: level,
        ...played.session,
        bumped: played.move === "up"
      }).run(
        SaveDayNight.make({ svg, name }),
        Celebrate.make({}),
        ...markLevelUp(Game, played),
        ...cueIf(sound, "fanfare")
      )
    },
    SucceededSaveDayNight: ($, { droppedOldest }) => {
      const text = textFor($.props.preferences.language)
      return $.evolve({ notice: droppedOldest ? text.strings.ui.galleryFull : strings(text).saved })
    },
    FailedSaveDayNight: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    CompletedWaitForNightfall: ($, { seed }) =>
      seed === $.model.seed && $.model.setting
        ? $.evolve({ phase: "night", setting: false, picked: null, needCrayon: false })
        : $.model,
    ClickedAgain: ($) => $.evolve({ ...freshRound, seed: nextSeed($.model.seed), bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const round = makeDayNight(model.solvedLevel ?? level, model.seed)
    const phase = model.phase
    const fills = model[phase]
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: phase === "day" ? s.introDay : s.introNight, preferences: h.props.preferences }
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
        toggle: DayAndNightMessage.ToggledAge(),
        pick: (band) => DayAndNightMessage.PickedAge({ band })
      })
    ]
    const postcard = (which: Phase) =>
      h.figure
        .key(which)
        .class("flex flex-col items-center gap-1 m-0 w-40 narrow:w-32")
        .children(
          h.div
            .class("w-full p-1 border-3 border-ink rounded-3xl bg-card shadow-hard-3")
            .children(Scene(h, { round, phase: which, fills: model[which], setting: false, tap: null, text })),
          h.figcaption
            .class("inline-flex items-center gap-1 font-display text-[1.1rem]")
            .children(Icon(h, which === "day" ? "sunny" : "moonlit", "size-5"), s[which])
        )
    const stage = loading
      ? []
      : [
          h.div
            .key(`scene-${model.seed}`)
            .class("flex flex-col items-center justify-center gap-[3cqh] size-full py-[2cqh]")
            .children(
              h.div.class("flex-1 min-h-0 w-full grid place-items-center @container-size").children(
                h.div
                  .key(`frame-${phase}`)
                  .class(
                    "w-[min(100cqw,145cqh)] p-[1.2cqh] border-3 border-ink rounded-5xl shadow-hard-5 transition-colors duration-700 motion-reduce:transition-none",
                    phase === "day" ? "bg-butter" : "bg-ink",
                    "motion-safe:animate-swirl"
                  )
                  .attrs({ role: "group", "aria-label": phase === "day" ? s.dayPicture : s.nightPicture })
                  .children(
                    Scene(h, {
                      round,
                      phase,
                      fills,
                      setting: model.setting,
                      tap: model.finished || model.setting ? null : (part) => DayAndNightMessage.TappedPart({ part }),
                      text
                    })
                  )
              ),
              CrayonRow(h, {
                label: phase === "day" ? s.dayCrayons : s.nightCrayons,
                choices: round.crayons[phase].map((color) => ({
                  id: color,
                  ink: DayNightInks[color],
                  label: crayonName(text, color)
                })),
                picked: model.picked,
                missed: model.missed,
                disabled: model.finished || model.setting,
                pick: (color) => DayAndNightMessage.PickedCrayon({ color })
              })
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              detail: model.notice,
              levelUp: model.bumped ? s.levelUp : null,
              art: PhaseIds.map(postcard),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: DayAndNightMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: DayAndNightMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.finished
      ? Bubble(h, { key: "finished", tone: "bg-mint", icon: "sparkle", children: [s.finished] })
      : model.setting
        ? Bubble(h, { key: "setting", tone: "bg-lilac", icon: "moonlit", children: [s.nightfall] })
        : model.missed !== null
          ? Bubble(h, {
              key: `oops-${model.oops}`,
              tone: "bg-blush",
              icon: phase === "day" ? "sunny" : "moonlit",
              children: [phase === "day" ? s.tooDark : s.tooBright]
            })
          : model.needCrayon
            ? Bubble(h, { key: "crayon", tone: "bg-baby", icon: "hand", children: [s.pickCrayon] })
            : Bubble(h, {
                key: `tip-${phase}`,
                tone: phase === "day" ? "bg-butter" : "bg-lilac",
                icon: phase === "day" ? "sunny" : "moonlit",
                children: [phase === "day" ? s.tipDay : s.tipNight]
              })
    const done = round.parts.filter((part) => fills.some((painted) => painted.part === part)).length
    const side = [
      bubble,
      h.div
        .key("phases")
        .class("flex items-center justify-center gap-2")
        .attrs({ role: "group", "aria-label": fill(s.progress, { done, total: round.parts.length }) })
        .children(
          PhaseIds.map((which) =>
            h.span
              .key(which)
              .class(
                "inline-flex items-center gap-1.5 px-3 py-1.5 border-3 border-ink rounded-full font-display text-[1.05rem] transition-colors duration-300",
                which === phase ? (which === "day" ? "bg-sun" : "bg-grape text-white") : "bg-card opacity-60"
              )
              .attr("aria-current", which === phase ? "step" : undefined)
              .children(Icon(h, which === "day" ? "sunny" : "moonlit", "size-5"), s[which])
          ),
          h.span.class("font-display text-[1.05rem]").children(fill(s.count, { done, total: round.parts.length }))
        )
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const DayAndNightPage = DayAndNightPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(SaveDayNight.layer, PlayCue.layer, GameProgressLayer))
)
