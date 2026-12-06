import { Command, Component, UiSchema } from "@effect/ui"
import { Canvas, Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { findPicture } from "../../catalog/pictures.ts"
import { GameProgressLayer, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { DifferenceColors } from "../../constants/puzzle-games.ts"
import { Preferences } from "../../domain/preferences.ts"
import { finishRound, newLevelSession, sessionLevel, startSession } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { hitDifference, nextHint } from "../../engine/spot-the-difference.ts"
import { fill, plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGallery } from "../../queries/list-gallery.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { DifferenceMaker, DifferenceSet } from "../../services/difference-maker.ts"
import {
  PictureChoice,
  PicturePicker,
  exampleChoices,
  galleryChoices
} from "../../components/game-kit/picture-picker.ts"
import {
  pickFrame,
  PlayRail,
  RailButton,
  RailDivider,
  RailLayout,
  stageArea
} from "../../components/game-kit/rail-layout.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { BigButton, ChoiceButton, ChoiceRow, Hint } from "../../components/game-kit/play-controls.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { nextSeed } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import type { LevelSession } from "../../engine/level-session.ts"

const Status = Schema.Literals(["idle", "loading", "ready", "failed"])

export const SpotTheDifferenceMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  PickedCount: { count: Schema.Number },
  PickedPicture: { choice: PictureChoice },
  ClickedMorePictures: {},
  SucceededBuildDifferences: { set: DifferenceSet },
  FailedBuildDifferences: {},
  TappedPicture: { x: Schema.Number, y: Schema.Number },
  ClickedHint: {},
  CompletedWaitForHint: { index: Schema.Number },
  CompletedWaitForMiss: { misses: Schema.Number },
  ClickedAgain: {},
  ClickedNewPicture: {}
})
type SpotTheDifferenceMessage = typeof SpotTheDifferenceMessage.Type

export class BuildDifferences extends Command.Service<BuildDifferences>()("play/BuildDifferences", {
  args: { image: Schema.String, art: Schema.String, count: Schema.Number, seed: Schema.Number },
  success: SpotTheDifferenceMessage,
  mode: "switch"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const maker = yield* DifferenceMaker
      return (request) =>
        maker.make(request).pipe(
          Effect.match({
            onSuccess: (set) => SpotTheDifferenceMessage.SucceededBuildDifferences({ set }),
            onFailure: () => SpotTheDifferenceMessage.FailedBuildDifferences()
          })
        )
    })
  )
}

const Game = "spot-the-difference" as const

const counts = AppConfig.spotTheDifference.counts

const ladder = AppConfig.spotTheDifference.ladder

const countAt = (level: number): number => counts[Math.max(0, Math.min(counts.length, level) - 1)] ?? counts[0]

const levelOf = (count: number): number => Math.max(1, counts.findIndex((candidate) => candidate >= count) + 1)

const sessionCount = (session: LevelSession, saved: ReadonlyArray<ProgressMark>): number =>
  countAt(sessionLevel(session, saved, ladder))

export const WaitForHint = Command.make("WaitForHint", { args: { index: Schema.Number } }, ({ index }) =>
  Effect.sleep(Duration.millis(AppConfig.spotTheDifference.hintMs)).pipe(
    Effect.as(SpotTheDifferenceMessage.CompletedWaitForHint({ index }))
  )
)

export const WaitForMiss = Command.make(
  "WaitForMiss",
  { mode: "switch", args: { misses: Schema.Number } },
  ({ misses }) =>
    Effect.sleep(Duration.millis(AppConfig.spotTheDifference.missMs)).pipe(
      Effect.as(SpotTheDifferenceMessage.CompletedWaitForMiss({ misses }))
    )
)

const Miss = Schema.Struct({ x: Schema.Number, y: Schema.Number })

const build = (choice: PictureChoice, count: number, seed: number) => {
  const art = findPicture(choice.pictureId)?.art ?? ""
  return BuildDifferences.make({ image: choice.image, art, count, seed })
}

const percent = (value: number) => `${(value / AppConfig.spotTheDifference.size) * 100}%`

const Ring = (
  h: Html.H<SpotTheDifferenceMessage>,
  spot: { readonly x: number; readonly y: number; readonly radius: number },
  key: string,
  kind: "found" | "hint" | "miss"
) =>
  h.span
    .key(key)
    .class(
      "absolute rounded-full border-[5px] pointer-events-none",
      kind === "found"
        ? "motion-safe:animate-swirl shadow-[0_0_0_3px_#fff]"
        : kind === "miss"
          ? "motion-safe:animate-swirl border-dashed shadow-[0_0_0_3px_#fff]"
          : "motion-safe:animate-pulse border-dashed bg-sun/30"
    )
    .style({
      left: percent(spot.x - spot.radius),
      top: percent(spot.y - spot.radius),
      width: percent(spot.radius * 2),
      height: percent(spot.radius * 2),
      borderColor: DifferenceColors[kind]
    })

const Picture = (
  h: Html.H<SpotTheDifferenceMessage>,
  options: {
    readonly key: string
    readonly image: string
    readonly label: string
    readonly set: DifferenceSet
    readonly found: ReadonlyArray<number>
    readonly hint: number | null
    readonly miss: { readonly x: number; readonly y: number } | null
    readonly misses: number
  }
) => {
  const size = AppConfig.spotTheDifference.size
  const hinted = options.hint === null ? undefined : options.set.spots[options.hint]
  return h.div
    .key(options.key)
    .class(
      "relative aspect-square w-[min(calc(50cqw-10px),100cqh)] overflow-hidden border-3 border-ink rounded-3xl bg-white shadow-hard-6 tall:w-[min(100cqw,calc(50cqh-10px))]"
    )
    .children(
      Canvas.view(h, {
        width: size,
        height: size,
        pixelRatio: AppConfig.spotTheDifference.renderSize / size,
        shapes: [Canvas.Image({ src: options.image, x: 0, y: 0, width: size, height: size })],
        onPointerDown: ({ x, y }) => SpotTheDifferenceMessage.TappedPicture({ x, y })
      })
        .class("block touch-none cursor-pointer")
        .style({ width: "100%", height: "100%" })
        .attrs({ role: "img", "aria-label": options.label }),
      options.found.map((index) => {
        const spot = options.set.spots[index]
        return spot === undefined ? null : Ring(h, spot, `found-${index}`, "found")
      }),
      hinted !== undefined && Ring(h, hinted, `hint-${options.hint}`, "hint"),
      options.miss !== null &&
        Ring(h, { ...options.miss, radius: AppConfig.spotTheDifference.missRadius }, `miss-${options.misses}`, "miss")
    )
}

const FoundCounter = (h: Html.H<SpotTheDifferenceMessage>, total: number, found: number, text: Text) =>
  h.div
    .class("flex flex-wrap items-center justify-center gap-1.5")
    .attrs({
      role: "img",
      "aria-label": fill(text.strings.games["spot-the-difference"].found, { found, total })
    })
    .children(
      Array.from({ length: total }, (_, index) =>
        h.span
          .key(String(index))
          .class(
            "grid place-items-center size-9 border-3 border-ink rounded-full text-white transition-colors duration-300 motion-reduce:transition-none",
            index < found ? "motion-safe:animate-swirl" : "bg-card"
          )
          .style(index < found ? { background: DifferenceColors.found } : {})
          .children(index < found && Icon(h, "check", "size-5"))
      )
    )

export const SpotTheDifferencePageNoDeps = Html.component({
  name: "SpotTheDifferencePage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    ...LevelSessionFields,
    pickSeed: Schema.Number,
    choice: Schema.NullOr(PictureChoice),
    status: Status,
    set: Schema.NullOr(DifferenceSet),
    found: Schema.Array(Schema.Number),
    hint: Schema.NullOr(Schema.Number),
    hints: Schema.Number,
    miss: Schema.NullOr(Miss),
    misses: Schema.Number,
    seed: Schema.Number,
    change: Schema.NullOr(Schema.Literals(["up", "down"]))
  }),
  message: SpotTheDifferenceMessage,
  queries: {
    gallery: { query: ListGallery, args: () => ({}) },
    progress: { query: ListGameProgress, args: () => ({ game: Game }) }
  },
  restore: (model) => ({
    ...model,
    choice: null,
    status: "idle" as const,
    set: null,
    found: [],
    hint: null,
    miss: null,
    misses: 0
  })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      pickSeed: 0,
      choice: null,
      status: "idle",
      set: null,
      found: [],
      hint: null,
      hints: 0,
      miss: null,
      misses: 0,
      seed: 0,
      change: null
    }).run(rollSeed(SpotTheDifferenceMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ pickSeed: seed, seed }),
    PickedCount: ($, { count }) => {
      const step = $.evolve({ ...newLevelSession, level: levelOf(count) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedPicture: ($, { choice }) => {
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      const seed = nextSeed($.model.seed)
      return $.evolve({
        ...session,
        choice,
        seed,
        status: "loading",
        set: null,
        found: [],
        hint: null,
        hints: 0,
        miss: null,
        misses: 0,
        change: null
      }).run(build(choice, countAt(session.level), seed))
    },
    ClickedMorePictures: ($) => $.evolve({ pickSeed: (seed) => seed + 1 }),
    SucceededBuildDifferences: ($, { set }) =>
      set.spots.length === 0
        ? $.evolve({ status: "failed" })
        : $.evolve({ status: "ready", set, found: [], hint: null, hints: 0, miss: null, misses: 0, change: null }),
    FailedBuildDifferences: ($) => $.evolve({ status: "failed" }),
    TappedPicture: ($, { x, y }) => {
      const set = $.model.set
      if (set === null || $.model.found.length >= set.spots.length) {
        return $.model
      }
      const index = hitDifference(set.spots, $.model.found, x, y, AppConfig.spotTheDifference.tapSlop)
      if (index < 0) {
        const misses = $.model.misses + 1
        return $.evolve({ miss: { x, y }, misses }).run(
          WaitForMiss.make({ misses }),
          ...cueIf($.props.preferences.sound, "blip")
        )
      }
      const found = [...$.model.found, index]
      const done = found.length >= set.spots.length
      if (!done) {
        const step = $.evolve({ found, miss: null, misses: 0, hint: (hint) => (hint === index ? null : hint) })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      }
      const played = finishRound($.model, savedMarks($.queries.progress), judgeRound($.model.hints, ladder), ladder)
      return $.evolve({
        ...played.session,
        found,
        hint: null,
        miss: null,
        misses: 0,
        change: played.move === "stay" ? null : played.move
      }).run(Celebrate.make({}), ...markLevelUp(Game, played), ...cueIf($.props.preferences.sound, "fanfare"))
    },
    ClickedHint: ($) => {
      const set = $.model.set
      const index = set === null ? -1 : nextHint(set.spots, $.model.found)
      if (index < 0) {
        return $.model
      }
      const step = $.evolve({ hint: index, hints: (hints) => hints + 1 }).run(WaitForHint.make({ index }))
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    CompletedWaitForHint: ($, { index }) => ($.model.hint === index ? $.evolve({ hint: null }) : $.model),
    CompletedWaitForMiss: ($, { misses }) => ($.model.misses === misses ? $.evolve({ miss: null }) : $.model),
    ClickedAgain: ($) => {
      const choice = $.model.choice
      const seed = nextSeed($.model.seed)
      return choice === null
        ? $.model
        : $.evolve({
            status: "loading",
            set: null,
            found: [],
            hint: null,
            hints: 0,
            miss: null,
            misses: 0,
            seed,
            change: null
          }).run(build(choice, sessionCount($.model, savedMarks($.queries.progress)), seed))
    },
    ClickedNewPicture: ($) =>
      $.evolve({
        choice: null,
        status: "idle",
        set: null,
        found: [],
        hint: null,
        hints: 0,
        miss: null,
        misses: 0,
        change: null,
        pickSeed: (seed) => seed + 1
      })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games["spot-the-difference"]
    const header = GameHeader(h, {
      text,
      title: text.strings.apps["spot-the-difference"].name,
      speak: { text: text.strings.games["spot-the-difference"].intro, preferences: h.props.preferences }
    })
    if (model.choice === null) {
      const gallery = AsyncResult.isSuccess(h.queries.gallery) ? h.queries.gallery.value : []
      return h.main.class(pickFrame).children(
        header,
        Hint(h, strings.intro),
        ChoiceRow(h, {
          label: strings.countLabel,
          children: AppConfig.spotTheDifference.counts.map((count) =>
            ChoiceButton(h, {
              key: String(count),
              label: plural(text, strings.differences, count),
              pressed: sessionCount(model, savedMarks(h.queries.progress)) === count,
              message: SpotTheDifferenceMessage.PickedCount({ count })
            }).children(
              h.span
                .class("flex flex-wrap justify-center gap-1 w-14")
                .attr("aria-hidden", "true")
                .children(
                  Array.from({ length: count }, (_, index) =>
                    h.span.key(String(index)).class("size-3 rounded-full border-2 border-ink bg-mint")
                  )
                ),
              h.span(String(count))
            )
          )
        }),
        PicturePicker(h, {
          title: strings.pickPicture,
          yourPictures: strings.yourPictures,
          morePictures: strings.morePictures,
          gallery: galleryChoices(gallery, true),
          examples: exampleChoices(model.pickSeed, AppConfig.spotTheDifference.examples, text.language),
          onPick: (choice) => SpotTheDifferenceMessage.PickedPicture({ choice }),
          onMore: SpotTheDifferenceMessage.ClickedMorePictures()
        })
      )
    }
    const set = model.set
    const total = set?.spots.length ?? 0
    const done = set !== null && model.found.length >= total
    return RailLayout(h).children(
      h.div
        .class("[grid-area:head] flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0")
        .children(
          h.div.class("mr-auto").children(header),
          set !== null && FoundCounter(h, total, model.found.length, text)
        ),
      h.div.class(stageArea, "grid place-items-center @container-size").children(
        set === null
          ? h.p
              .class(
                "m-0 flex items-center gap-3 px-5 py-4 border-3 border-ink rounded-3xl bg-card font-display text-[1.3rem]"
              )
              .attr("role", model.status === "failed" ? "alert" : "status")
              .children(
                Icon(h, model.status === "failed" ? "question" : "sparkle", "size-8 motion-safe:animate-spin"),
                model.status === "failed" ? strings.failed : strings.loading
              )
          : h.div.class("flex items-center justify-center gap-4 tall:flex-col tall:gap-3").children(
              Picture(h, {
                key: "left",
                image: set.left,
                label: strings.firstLabel,
                set,
                found: model.found,
                hint: model.hint,
                miss: model.miss,
                misses: model.misses
              }),
              Picture(h, {
                key: "right",
                image: set.right,
                label: strings.secondLabel,
                set,
                found: model.found,
                hint: model.hint,
                miss: model.miss,
                misses: model.misses
              })
            ),
        done &&
          FinishCard(h, {
            look: "bottom",
            title: strings.won,
            detail:
              model.change === "up"
                ? strings.moreDifferences
                : model.change === "down"
                  ? strings.fewerDifferences
                  : null,
            actions: [
              BigButton(h, {
                icon: "shuffle",
                label: strings.again,
                message: SpotTheDifferenceMessage.ClickedAgain(),
                tone: "primary"
              }),
              BigButton(h, {
                icon: "gallery",
                label: strings.newPicture,
                message: SpotTheDifferenceMessage.ClickedNewPicture(),
                tone: "done"
              })
            ]
          })
      ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: SpotTheDifferenceMessage.ClickedHint(),
          glow: model.misses >= AppConfig.spotTheDifference.glowHintAfterMisses && model.hint === null && !done,
          disabled: set === null || done
        }),
        RailDivider(h),
        RailButton(h, { icon: "shuffle", label: strings.again, message: SpotTheDifferenceMessage.ClickedAgain() }),
        RailButton(h, {
          icon: "gallery",
          label: strings.newPicture,
          message: SpotTheDifferenceMessage.ClickedNewPicture()
        })
      )
    )
  }
})

export const SpotTheDifferencePage = SpotTheDifferencePageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(PlayCue.layer, GameProgressLayer, ListGallery.layer, BuildDifferences.layer).pipe(
      Layer.provide(DifferenceMaker.layer)
    )
  )
)
