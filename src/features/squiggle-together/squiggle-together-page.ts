import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema, Duration } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import {
  ClearSquiggle,
  FinishSquiggleArt,
  KeepSquiggle,
  SaveSquiggleArt,
  SquigglePadLayer,
  UndoSquiggle,
  WipeSquiggle
} from "../../commands/squiggle-pad.ts"
import { AppConfig } from "../../config.ts"
import { CastleSquiggleInk, PlayerTokens } from "../../constants/squiggle-together.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { AgeBand } from "../../domain/age-band.ts"
import { newLevelSession, pickAge, sessionBand, sessionLevel, startSession } from "../../engine/level-session.ts"
import { castleSquiggle, cleanCaption, firstSquiggler, otherPlayer } from "../../engine/squiggle-together.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import type { SquiggleSettings } from "../../services/squiggle-pads.ts"
import { startBrushSize, startInk } from "../../components/game-kit/pad-kit.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { Game, SquiggleTogetherMessage, SquiggleTogetherModel } from "./squiggle-together-message.ts"
import { lineFor } from "./components/squiggle-lines.ts"
import { PickScreen } from "./components/pick-screen.ts"
import { PlayScreen } from "./components/play-screen.ts"

const config = AppConfig.squiggleTogether
const ladder = config.ladder

export const SquiggleTogetherEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

type SquiggleCommand =
  | ReturnType<typeof SpeakWords.make>
  | PlayCueCommand
  | ReturnType<typeof WipeSquiggle.make>
  | ReturnType<typeof KeepSquiggle.make>
  | MarkGameProgressCommand

const say = (props: { readonly preferences: Preferences }, line: string): ReadonlyArray<SquiggleCommand> =>
  props.preferences.sound
    ? [
        SpeakWords.make({
          delay: Duration.millis(config.speakDelayMs),
          words: line,
          language: props.preferences.language
        })
      ]
    : []

const padSettings = (model: SquiggleTogetherModel, band: AgeBand): SquiggleSettings => {
  const offer =
    model.mode === "solo"
      ? {
          key: model.seed,
          ink: CastleSquiggleInk,
          points: castleSquiggle(seededRandom(model.seed), {
            turns: config.squiggleSizes[band],
            margin: config.squiggleMargin,
            samples: config.squiggleSamples
          })
        }
      : null
  if (model.phase === "squiggle") {
    return {
      ink: PlayerTokens[model.squiggler].ink,
      brushSize: config.squiggleBrush,
      drawing: true,
      square: false,
      offer
    }
  }
  return { ink: model.ink, brushSize: model.brushSize, drawing: model.phase === "picture", square: false, offer }
}

const fresh = {
  undoable: 0,
  strokes: 0,
  drawer: null,
  startOverOpen: false,
  asked: null,
  caption: "",
  finished: null,
  notice: null
} as const

export const SquiggleTogetherPageNoDeps = Html.component({
  name: "SquiggleTogetherPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: SquiggleTogetherModel,
  message: SquiggleTogetherMessage,
  events: SquiggleTogetherEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  },
  restore: (model) => ({ ...model, phase: "pick" as const, ...fresh })
}).make({
  init: ($) =>
    $.set({
      phase: "pick",
      mode: "together",
      ...newLevelSession,
      squiggler: "star",
      round: 0,
      seed: 0,
      ink: startInk($.props.preferences.ink),
      brushSize: startBrushSize($.props.preferences.brushSize),
      ...fresh
    }).run(rollSeed(SquiggleTogetherMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(SquiggleTogetherEvents.RequestedBack()),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve(session).run(...cueIf($.props.preferences.sound, "blip"), markLevel(Game, session.level))
    },
    ClickedSpeak: ($) => {
      const text = textFor($.props.preferences.language)
      const band = sessionBand($.model, savedMarks($.queries.progress), ladder)
      return $.run(
        SpeakWords.make({
          delay: Duration.millis(config.speakDelayMs),
          words: lineFor(text, $.model, band),
          language: $.props.preferences.language
        })
      )
    },
    PickedMode: ($, { mode }) => {
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      const model: SquiggleTogetherModel = {
        ...$.model,
        ...fresh,
        ...session,
        mode,
        phase: mode === "solo" ? "picture" : "squiggle",
        squiggler: firstSquiggler(session.band),
        round: 0,
        seed: nextSeed($.model.seed)
      }
      return $.set(model).run(...cueIf($.props.preferences.sound, "pop"))
    },
    ChangedPad: ($, { undoable, strokes }) => $.evolve({ undoable, strokes }),
    PickedCrayon: ($, { ink }) => $.evolve({ ink, drawer: null }).run(...cueIf($.props.preferences.sound, "blip")),
    PickedBrushSize: ($, { px }) => $.evolve({ brushSize: px, drawer: null }),
    OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
    ClosedDrawer: ($) => $.evolve({ drawer: null }),
    ClickedUndo: ($) => $.run(UndoSquiggle.make()),
    ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
    RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
    ClickedConfirmStartOver: ($) => $.evolve({ startOverOpen: false }).run(ClearSquiggle.make()),
    ClickedPass: ($) => {
      if ($.model.phase !== "squiggle" || $.model.strokes === 0) {
        return $.model
      }
      const model: SquiggleTogetherModel = { ...$.model, phase: "handover", drawer: null }
      return $.set(model).run(KeepSquiggle.make(), ...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedReady: ($) => {
      if ($.model.phase !== "handover") {
        return $.model
      }
      const model: SquiggleTogetherModel = { ...$.model, phase: "picture", strokes: 0, undoable: 0 }
      return $.set(model).run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedNewSquiggle: ($) =>
      $.model.mode !== "solo"
        ? $.model
        : $.evolve({ seed: nextSeed($.model.seed), strokes: 0, undoable: 0 }).run(
            ...cueIf($.props.preferences.sound, "pop")
          ),
    ClickedPictureDone: ($) => {
      if ($.model.phase !== "picture" || $.model.strokes === 0) {
        return $.model
      }
      const model: SquiggleTogetherModel = { ...$.model, phase: "talk", drawer: null, asked: null }
      return $.set(model).run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedPrompt: ($, { prompt }) => $.evolve({ asked: prompt }).run(...cueIf($.props.preferences.sound, "blip")),
    ClickedSpeakPrompt: ($, { prompt }) =>
      $.run(...say($.props, textFor($.props.preferences.language).strings.games[Game].prompts[prompt])),
    UpdatedCaption: ($, { value }) => $.evolve({ caption: cleanCaption(value, config.captionLimit) }),
    ClickedKeep: ($) =>
      $.model.phase !== "talk"
        ? $.model
        : $.run(
            FinishSquiggleArt.make({
              pictureId: appPictureId(Game),
              name: $.model.caption.trim() || textFor($.props.preferences.language).strings.apps[Game].name,
              caption: $.model.caption
            }).pipe(
              Command.match({
                onSuccess: ({ image, droppedOldest }) =>
                  SquiggleTogetherMessage.SucceededFinishSquiggleArt({ image, droppedOldest }),
                onFailure: () => SquiggleTogetherMessage.FailedFinishSquiggleArt()
              })
            )
          ),
    SucceededFinishSquiggleArt: ($, { image, droppedOldest }) => {
      const text = textFor($.props.preferences.language)
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const model: SquiggleTogetherModel = {
        ...$.model,
        phase: "finished",
        finished: image,
        notice: droppedOldest ? text.strings.ui.galleryFull : null
      }
      return $.set(model).run(Celebrate.make(), markLevel(Game, level), ...cueIf($.props.preferences.sound, "fanfare"))
    },
    FailedFinishSquiggleArt: ($) => {
      const text = textFor($.props.preferences.language)
      return $.evolve({ phase: "finished", notice: text.strings.ui.saveUnavailable }).run(Celebrate.make())
    },
    ClickedSaveDrawing: ($) =>
      $.run(
        SaveSquiggleArt.make({
          name: $.model.caption.trim() || textFor($.props.preferences.language).strings.apps[Game].name,
          caption: $.model.caption
        }).pipe(
          Command.match({
            onSuccess: () => SquiggleTogetherMessage.SucceededSaveSquiggleArt(),
            onFailure: (error) => SquiggleTogetherMessage.FailedSaveSquiggleArt({ reason: error.reason })
          })
        )
      ),
    SucceededSaveSquiggleArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
    FailedSaveSquiggleArt: ($, { reason }) =>
      $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
    ClickedPrint: ($) => ($.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished }))),
    ClickedSwap: ($) => {
      const solo = $.model.mode === "solo"
      const model: SquiggleTogetherModel = {
        ...$.model,
        ...fresh,
        phase: solo ? "picture" : "squiggle",
        squiggler: solo ? $.model.squiggler : otherPlayer($.model.squiggler),
        round: $.model.round + 1,
        seed: nextSeed($.model.seed)
      }
      return $.set(model).run(...(solo ? [] : [WipeSquiggle.make()]), ...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedModes: ($) => $.evolve({ phase: "pick", ...fresh })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const band = sessionBand(model, savedMarks(h.queries.progress), ladder)
    const voice =
      h.props.preferences.sound && h.props.preferences.voice && AsyncResult.getOrElse(h.queries.voice, () => false)
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    return model.phase === "pick"
      ? PickScreen(h, model, band, text, voice)
      : PlayScreen(h, model, band, text, voice, features, padSettings(model, band))
  }
})

export const SquiggleTogetherPage = SquiggleTogetherPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(SquigglePadLayer, GameProgressLayer))
)
