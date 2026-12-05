import { Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema } from "effect"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { MysteryPictures } from "../../constants/mystery-picture.ts"
import { findPicture } from "../../catalog/pictures.ts"
import { Preferences } from "../../domain/preferences.ts"
import { pickChoices, pickMystery, revealsBeforeGuess } from "../../engine/mystery-picture.ts"
import { pictureName } from "../../i18n/content.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { PictureAreas } from "../../services/picture-areas.ts"
import { button, ui } from "../../styles/ui.ts"
import { PlayHeader } from "../../components/game-kit/play-header.ts"
import { MysteryCanvas } from "./components/mystery-canvas.ts"
import { MysteryPictureMessage } from "./mystery-picture-message.ts"
import { CelebrateBoard } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { PictureId } from "../../domain/ids.ts"

const Config = AppConfig.mysteryPicture

const MysteryPictureModel = Schema.Struct({
  seed: Schema.Number,
  round: Schema.Number,
  pictureId: Schema.NullOr(PictureId),
  recent: Schema.Array(PictureId),
  status: Schema.Literals(["loading", "ready", "failed"]),
  pieces: Schema.Number,
  revealed: Schema.Array(Schema.Number),
  choices: Schema.Array(PictureId),
  wrong: Schema.Array(PictureId),
  solved: Schema.Boolean
})
type Model = typeof MysteryPictureModel.Type

const MysteryPictureDef = Html.component({
  name: "MysteryPicturePage",
  props: Schema.Struct({ preferences: Preferences }),
  model: MysteryPictureModel,
  message: MysteryPictureMessage
})

const Pool: ReadonlyArray<PictureId> = MysteryPictures.flatMap((id) => {
  const picture = findPicture(id)
  return picture !== undefined && picture.example !== null ? [picture.id] : []
})

const startRound = (model: Model, seed: number, round: number): Model => {
  const recent = model.pictureId === null ? model.recent : [...model.recent, model.pictureId].slice(-Config.recent)
  return {
    ...model,
    seed,
    round,
    recent,
    pictureId: pickMystery(Pool, recent, seededRandom(seed + round * 7919)),
    status: "loading",
    pieces: 0,
    revealed: [],
    choices: [],
    wrong: [],
    solved: false
  }
}

const nameOf = (pictureId: PictureId, text: Text): string => {
  const picture = findPicture(pictureId)
  return picture === undefined ? "" : pictureName(picture, text.language)
}

const page =
  "fixed inset-x-0 top-0 bottom-(--bar-space) mx-auto max-w-[calc(100dvh-var(--bar-space)+230px)] tall:max-w-none flex flex-col gap-3 bg-bg pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) compact:gap-2"

const panel = `flex flex-col items-center gap-3 w-full p-4 ${ui.panel} text-center tall:p-3 tall:gap-2.5`

const Progress = (h: Html.H<MysteryPictureMessage>, model: Model) => {
  const goal = revealsBeforeGuess(model.pieces, Config)
  return h.div
    .class("flex flex-wrap justify-center gap-1.5")
    .attr("aria-hidden", "true")
    .children(
      Array.from({ length: goal }, (_, index) =>
        h.span
          .key(`dot-${index}`)
          .class(
            "size-4 rounded-full border-2 border-ink transition-colors duration-200 motion-reduce:transition-none",
            index < model.revealed.length ? "bg-sun" : "bg-snow"
          )
      )
    )
}

const Choice = (h: Html.H<MysteryPictureMessage>, model: Model, pictureId: PictureId, text: Text) => {
  const picture = findPicture(pictureId)
  const wrong = model.wrong.includes(pictureId)
  const right = model.solved && pictureId === model.pictureId
  return h.button
    .key(`choice-${pictureId}`)
    .class(
      "relative w-[132px] aspect-square p-1 tall:flex-1 tall:min-w-0 tall:w-auto tall:max-w-[132px] border-3 border-ink rounded-3xl bg-white shadow-hard-3 overflow-hidden transition-[scale,opacity,translate] duration-150 active:translate-0.5 active:shadow-press motion-reduce:transition-none",
      wrong && "opacity-35 grayscale",
      right && "bg-sun scale-105 shadow-picked"
    )
    .attrs({
      type: "button",
      "aria-label": fill(text.strings.games["mystery-picture"].choice, { name: nameOf(pictureId, text) }),
      "aria-disabled": String(wrong || model.solved)
    })
    .on("click", MysteryPictureMessage.PickedChoice({ pictureId }))
    .children(
      picture !== undefined &&
        picture.exampleThumb !== null &&
        h.img
          .class("size-full object-contain rounded-xl")
          .attrs({ src: picture.exampleThumb, alt: "", draggable: "false" }),
      wrong &&
        h.span
          .class("absolute inset-0 grid place-items-center")
          .children(
            h.span
              .class("grid place-items-center size-10 rounded-full border-3 border-ink bg-white")
              .children(Icon(h, "close"))
          )
    )
}

const SidePanel = (h: Html.H<MysteryPictureMessage>, model: Model, text: Text) => {
  const strings = text.strings.games["mystery-picture"]
  if (model.status === "failed") {
    return h.div.class(panel).attr("role", "alert").children(text.strings.ui.loadFailed)
  }
  if (model.solved && model.pictureId !== null) {
    return h.div
      .class(panel, "bg-sun")
      .attr("role", "status")
      .children(
        h.p
          .class("m-0 font-display text-[1.7rem] leading-tight tall:text-[1.4rem]")
          .children(fill(strings.solved, { name: nameOf(model.pictureId, text) })),
        h.button
          .class(button("primary", "gap-2"), "min-h-14 text-[1.1rem] justify-center")
          .attr("type", "button")
          .on("click", MysteryPictureMessage.ClickedNextMystery())
          .children(Icon(h, "sparkle"), strings.nextMystery)
      )
  }
  if (model.choices.length > 0) {
    return h.div.class(panel).children(
      h.p.class("m-0 font-display text-[1.6rem] leading-tight tall:text-[1.35rem]").children(strings.question),
      h.div
        .class("flex justify-center gap-3 w-full flex-col items-center tall:flex-row")
        .children(model.choices.map((pictureId) => Choice(h, model, pictureId, text))),
      h.p
        .class("m-0 min-h-[1.4em] text-muted font-display", model.wrong.length === 0 && "invisible")
        .attrs({ role: "status", "aria-live": "polite" })
        .children(model.wrong.length === 0 ? " " : strings.keepLooking)
    )
  }
  return h.div.class(panel).children(
    Icon(h, "question", "size-10 text-grape"),
    h.p
      .class("m-0 font-display text-[1.2rem] leading-snug")
      .attrs({ role: "status", "aria-live": "polite" })
      .children(model.status === "loading" ? strings.loading : strings.tapHint),
    model.status === "ready" && Progress(h, model)
  )
}

export const MysteryPicturePageNoDeps = MysteryPictureDef.make({
  init: ($) =>
    $.set({
      seed: 0,
      round: 0,
      pictureId: null,
      recent: [],
      status: "loading",
      pieces: 0,
      revealed: [],
      choices: [],
      wrong: [],
      solved: false
    }).run(rollSeed(MysteryPictureMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.set(startRound($.model, seed, 0)),
    CompletedLoadPieces: ($, { pieces }) => $.evolve({ status: "ready", pieces }),
    FailedLoadPieces: ($) => $.evolve({ status: "failed" }),
    TappedPiece: ($, { piece }) => {
      const model = $.model
      if (model.status !== "ready" || model.solved || model.pictureId === null || model.revealed.includes(piece)) {
        return model
      }
      const revealed = [...model.revealed, piece]
      const ready = model.choices.length === 0 && revealed.length >= revealsBeforeGuess(model.pieces, Config)
      const choices = ready
        ? pickChoices(model.pictureId, Pool, seededRandom(model.seed * 31 + model.round), Config.choices)
        : model.choices
      return $.evolve({ revealed, choices }).run(...cueIf($.props.preferences.sound, "pop"))
    },
    PickedChoice: ($, { pictureId }) => {
      const model = $.model
      if (model.solved || model.wrong.includes(pictureId)) {
        return model
      }
      if (pictureId === model.pictureId) {
        return $.evolve({ solved: true })
          .run(CelebrateBoard.make({}))
          .run(...cueIf($.props.preferences.sound, "fanfare"))
      }
      return $.evolve({ wrong: (wrong) => [...wrong, pictureId] }).run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedNextMystery: ($) => $.set(startRound($.model, nextSeed($.model.seed), $.model.round + 1))
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games["mystery-picture"]
    return h.section
      .attr("data-playing", "")
      .class(page)
      .children(
        PlayHeader(h, {
          text,
          title: text.strings.apps["mystery-picture"].name,
          action: { message: MysteryPictureMessage.ClickedNextMystery(), icon: "sparkle", label: strings.nextMystery }
        }),
        h.div.class("flex-1 min-h-0 flex gap-5 tall:flex-col tall:justify-center tall:gap-3").children(
          h.div
            .class(
              "relative flex-1 min-h-0 min-w-0 grid place-items-center @container-size tall:flex-initial tall:w-full tall:aspect-square"
            )
            .children(
              model.pictureId !== null &&
                MysteryCanvas(h, {
                  pictureId: model.pictureId,
                  revealed: model.revealed,
                  solved: model.solved,
                  label: model.solved ? nameOf(model.pictureId, text) : strings.question
                })
            ),
          h.div
            .class("flex-none flex flex-col justify-center w-[260px] tall:w-auto")
            .children(SidePanel(h, model, text))
        )
      )
  }
})

export const MysteryPicturePage = MysteryPicturePageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, PictureAreas.layer))
)
