import { Component, Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Queue, Schema, Stream } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { Preferences } from "../../domain/preferences.ts"
import { finishRound, newLevelSession, sessionLevel, startSession } from "../../engine/level-session.ts"
import type { LevelSession } from "../../engine/level-session.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { gridSide } from "../../engine/jigsaw.ts"
import { fill, plural, textFor } from "../../i18n/text.ts"
import { ListGallery } from "../../queries/list-gallery.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import {
  GridChoiceIcon,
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
import { attachJigsawTable } from "../../board/jigsaw-table.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { nextSeed } from "../../engine/random.ts"
import { LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { BigButton, ChoiceButton, ChoiceRow, Hint } from "../../components/game-kit/play-controls.ts"

const JigsawMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  PickedPieces: { pieces: Schema.Number },
  PickedPicture: { choice: PictureChoice },
  ClickedMorePictures: {},
  PlacedPiece: { placed: Schema.Number, total: Schema.Number },
  ClickedAgain: {},
  ClickedNewPicture: {}
})
type JigsawMessage = typeof JigsawMessage.Type

const Game = "jigsaw" as const

const counts = AppConfig.jigsaw.pieceCounts

const ladder = AppConfig.jigsaw.ladder

const piecesAt = (level: number): number => counts[Math.max(0, Math.min(counts.length, level) - 1)] ?? counts[0]

const levelOf = (pieces: number): number => Math.max(1, counts.findIndex((count) => count >= pieces) + 1)

interface JigsawTable extends LevelSession {
  readonly placed: number
  readonly solved: boolean
}

const leftSession = (table: JigsawTable, saved: ReadonlyArray<ProgressMark>): LevelSession => {
  const { band, level, wins, struggles } =
    !table.solved && table.placed > 0 && table.level !== null
      ? finishRound(table, saved, judgeRound(1, ladder), ladder).session
      : table
  return { band, level, wins, struggles }
}

const AttachJigsaw = Mount.makeStream(
  "AttachJigsaw",
  { args: { image: Schema.String, pieces: Schema.Number, seed: Schema.Number, label: Schema.String } },
  (node: HTMLElement, { image, pieces, seed, label }) =>
    Stream.callback<{ readonly placed: number; readonly total: number }>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          attachJigsawTable(node, {
            image,
            pieces,
            seed,
            label,
            onPlaced: (placed, total) => Queue.offerUnsafe(queue, { placed, total })
          })
        ),
        (detach) => Effect.sync(detach)
      )
    )
)

export const JigsawPageNoDeps = Html.component({
  name: "JigsawPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    ...LevelSessionFields,
    pickSeed: Schema.Number,
    choice: Schema.NullOr(PictureChoice),
    seed: Schema.Number,
    placed: Schema.Number,
    solved: Schema.Boolean,
    change: Schema.NullOr(Schema.Literals(["up", "down"]))
  }),
  message: JigsawMessage,
  queries: {
    gallery: { query: ListGallery, args: () => ({}) },
    progress: { query: ListGameProgress, args: () => ({ game: Game }) }
  }
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      pickSeed: 0,
      choice: null,
      seed: 0,
      placed: 0,
      solved: false,
      change: null
    }).run(rollSeed(JigsawMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ pickSeed: seed, seed, placed: 0, solved: false, change: null }),
    PickedPieces: ($, { pieces }) => {
      const step = $.evolve({ ...newLevelSession, level: levelOf(pieces) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedPicture: ($, { choice }) => {
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      const step = $.evolve({
        ...session,
        choice,
        seed: nextSeed($.model.seed),
        placed: 0,
        solved: false,
        change: null
      })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedMorePictures: ($) => $.evolve({ pickSeed: (seed) => seed + 1 }),
    PlacedPiece: ($, { placed, total }) => {
      const solved = placed >= total && !$.model.solved
      if (!solved) {
        const step = $.evolve({ placed })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      }
      const played = finishRound($.model, savedMarks($.queries.progress), judgeRound(0, ladder), ladder)
      return $.evolve({
        ...played.session,
        placed,
        solved: true,
        change: played.move === "stay" ? null : played.move
      }).run(Celebrate.make({}), ...markLevelUp(Game, played), ...cueIf($.props.preferences.sound, "fanfare"))
    },
    ClickedAgain: ($) => {
      return $.evolve({
        ...leftSession($.model, savedMarks($.queries.progress)),
        seed: nextSeed($.model.seed),
        placed: 0,
        solved: false,
        change: null
      })
    },
    ClickedNewPicture: ($) => {
      return $.evolve({
        ...leftSession($.model, savedMarks($.queries.progress)),
        choice: null,
        placed: 0,
        solved: false,
        change: null,
        pickSeed: (seed) => seed + 1
      })
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games["jigsaw"]
    const header = GameHeader(h, {
      text,
      title: text.strings.apps["jigsaw"].name,
      speak: { text: text.strings.games["jigsaw"].intro, preferences: h.props.preferences }
    })
    const choice = model.choice
    const chosen = piecesAt(sessionLevel(model, savedMarks(h.queries.progress), ladder))
    if (choice === null) {
      const gallery = AsyncResult.isSuccess(h.queries.gallery) ? h.queries.gallery.value : []
      return h.main.class(pickFrame).children(
        header,
        Hint(h, text.strings.games["jigsaw"].intro),
        ChoiceRow(h, {
          label: strings.piecesLabel,
          children: AppConfig.jigsaw.pieceCounts.map((count) =>
            ChoiceButton(h, {
              key: String(count),
              label: plural(text, strings.pieces, count),
              pressed: chosen === count,
              message: JigsawMessage.PickedPieces({ pieces: count })
            }).children(GridChoiceIcon(h, gridSide(count)), h.span(String(count)))
          )
        }),
        PicturePicker(h, {
          title: strings.pickPicture,
          yourPictures: strings.yourPictures,
          morePictures: strings.morePictures,
          gallery: galleryChoices(gallery, false),
          examples: exampleChoices(model.pickSeed, AppConfig.jigsaw.examples, text.language),
          onPick: (picked) => JigsawMessage.PickedPicture({ choice: picked }),
          onMore: JigsawMessage.ClickedMorePictures()
        })
      )
    }
    const total = model.solved ? Math.max(model.placed, 1) : chosen
    const progress = fill(strings.progress, { placed: model.placed, total })
    return RailLayout(h).children(
      h.div.class("[grid-area:head] min-w-0").children(header),
      h.div.class(stageArea, "flex flex-col gap-2").children(
        h.div.class("flex items-center gap-3 px-1").children(
          h.div
            .class("relative flex-1 h-5 overflow-hidden border-3 border-ink rounded-full bg-card")
            .attrs({ role: "progressbar", "aria-label": progress })
            .attr("aria-valuemin", "0")
            .attr("aria-valuemax", String(total))
            .attr("aria-valuenow", String(model.placed))
            .children(
              h.span
                .class(
                  "absolute inset-y-0 left-0 bg-mint transition-[width] duration-300 motion-reduce:transition-none"
                )
                .style({ width: `${(model.placed / total) * 100}%` })
            ),
          h.span.class("font-display text-[1.15rem] tabular-nums").children(`${model.placed}/${total}`)
        ),
        h.div
          .key(`${choice.key}-${total}-${model.seed}`)
          .class("relative flex-1 min-h-0")
          .attr("data-jigsaw", "")
          .onMount(
            AttachJigsaw({
              image: choice.image,
              pieces: total,
              seed: model.seed,
              label: strings.tableLabel
            }).pipe(Mount.map(({ placed, total }) => JigsawMessage.PlacedPiece({ placed, total })))
          ),
        model.solved &&
          FinishCard(h, {
            look: "top",
            title: strings.solved,
            detail: model.change === "up" ? strings.morePieces : model.change === "down" ? strings.fewerPieces : null,
            actions: [
              BigButton(h, {
                icon: "shuffle",
                label: strings.again,
                message: JigsawMessage.ClickedAgain(),
                tone: "primary"
              }),
              BigButton(h, {
                icon: "gallery",
                label: strings.newPicture,
                message: JigsawMessage.ClickedNewPicture(),
                tone: "done"
              })
            ]
          })
      ),
      PlayRail(h).children(
        RailButton(h, { icon: "shuffle", label: strings.again, message: JigsawMessage.ClickedAgain() }),
        RailDivider(h),
        RailButton(h, { icon: "gallery", label: strings.newPicture, message: JigsawMessage.ClickedNewPicture() })
      )
    )
  }
})

export const JigsawPage = JigsawPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer, ListGallery.layer))
)
