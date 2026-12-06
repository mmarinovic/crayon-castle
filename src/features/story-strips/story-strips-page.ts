import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import { PrintImage } from "../../commands/print-image.ts"
import {
  ClearSquiggle,
  FinishStoryStrip,
  SaveStoryStrip,
  SquigglePadLayer,
  UndoSquiggle
} from "../../commands/squiggle-pad.ts"
import { AppConfig } from "../../config.ts"
import { findStory, StoryInfos } from "../../constants/story-strips.ts"
import { Preferences } from "../../domain/preferences.ts"
import { startBrushSize, startInk } from "../../components/game-kit/pad-kit.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import {
  emptySlots,
  levelForStory,
  pickStory,
  placeCard,
  roundResult,
  stripShape,
  trayFor
} from "../../engine/story-strips.ts"
import { plural, saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { DrawScreen } from "./components/draw-screen.ts"
import { FinishedScreen } from "./components/finished-screen.ts"
import { OrderScreen } from "./components/order-screen.ts"
import { PickScreen } from "./components/pick-screen.ts"
import { TellScreen } from "./components/tell-screen.ts"
import { storyName, tellCaption } from "./components/story-text.ts"
import {
  Game,
  levelOf,
  roundOf,
  StoryStripsEvents,
  StoryStripsMessage,
  StoryStripsModel,
  WaitStep
} from "./story-strips-message.ts"

const config = AppConfig.storyStrips
const ladder = config.ladder

const WaitInStory = Command.make(
  "WaitInStory",
  { args: { ms: Schema.Number, step: WaitStep, round: Schema.Number } },
  ({ ms, step, round }) =>
    Effect.sleep(Duration.millis(ms)).pipe(Effect.as(StoryStripsMessage.CompletedStoryWait({ step, round })))
)

const placeMs = Duration.toMillis(Duration.millis(config.placeDelayMs))

const lineFor = (text: Text, model: StoryStripsModel): string => {
  const strings = text.strings.games[Game]
  const round = roundOf(model)
  switch (model.phase) {
    case "pick":
      return strings.intro
    case "order":
      return strings.orderSay
    case "draw":
      return round.missing === "next" ? strings.drawNextSay : strings.drawMiddleSay
    case "tell":
      return tellCaption(text, model, round)
    case "finished":
      return plural(text, strings.finishedTitle, round.slots - 1)
  }
}

const sayLine = (preferences: Preferences, voice: boolean, model: StoryStripsModel) =>
  preferences.sound && preferences.voice && voice
    ? [SpeakWords.make({ words: lineFor(textFor(preferences.language), model), language: preferences.language })]
    : []

const voiceOf = (result: AsyncResult.AsyncResult<boolean, unknown>): boolean =>
  AsyncResult.getOrElse(result, () => false)

const begin = (model: StoryStripsModel, storyId: string, level: number): StoryStripsModel => {
  const seed = nextSeed(model.seed)
  const story = findStory(storyId)
  const { missing } = stripShape(levelOf(level), story.panels.length)
  return {
    ...model,
    phase: "order",
    level,
    roundLevel: level,
    round: model.round + 1,
    storyId,
    seed,
    tray: trayFor(story.panels.length, missing, seededRandom(seed)),
    placed: emptySlots(story.panels.length, missing),
    selected: null,
    misses: 0,
    hints: 0,
    wrong: null,
    hinted: false,
    undoable: 0,
    strokes: 0,
    drawer: null,
    startOverOpen: false,
    drawing: null,
    image: null,
    tell: 0,
    tellSelf: false,
    seen: [...model.seen.filter((id) => id !== storyId), storyId],
    notice: null,
    change: "same"
  }
}

const tryPlace = (
  $: { readonly model: StoryStripsModel; readonly props: { readonly preferences: Preferences } },
  panel: number,
  slot: number
) => {
  const model = $.model
  const on = $.props.preferences.sound
  if (model.phase !== "order" || !model.tray.includes(panel)) {
    return { model, commands: [] }
  }
  const result = placeCard(model, panel, slot, roundOf(model).blank, config.hintAfterMisses)
  if (result._tag === "Missed") {
    return {
      model: { ...model, selected: null, wrong: panel, misses: result.misses, hinted: result.hinted },
      commands: [WaitInStory.make({ ms: config.wrongMs, step: "wrong", round: model.round }), ...cueIf(on, "blip")]
    }
  }
  return {
    model: { ...model, placed: result.placed, tray: result.tray, selected: null, wrong: null, hinted: result.hinted },
    commands: [
      ...cueIf(on, "pop"),
      ...(result.done ? [WaitInStory.make({ ms: placeMs, step: "placed", round: model.round })] : [])
    ]
  }
}

const initial = (preferences: Preferences): StoryStripsModel => ({
  phase: "pick",
  ...newLevelSession,
  roundLevel: 1,
  change: "same",
  round: 0,
  storyId: StoryInfos[0]?.id ?? "",
  seed: 0,
  tray: [],
  placed: [],
  selected: null,
  misses: 0,
  hints: 0,
  wrong: null,
  hinted: false,
  ink: startInk(preferences.ink),
  brushSize: startBrushSize(preferences.brushSize),
  undoable: 0,
  strokes: 0,
  drawer: null,
  startOverOpen: false,
  drawing: null,
  image: null,
  tell: 0,
  tellSelf: false,
  seen: [],
  notice: null
})

export const StoryStripsPageNoDeps = Html.component({
  name: "StoryStripsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: StoryStripsModel,
  message: StoryStripsMessage,
  events: StoryStripsEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  },
  restore: (model) => ({
    ...model,
    phase: "pick" as const,
    selected: null,
    wrong: null,
    drawer: null,
    startOverOpen: false
  })
}).make({
  init: ($) => $.set(initial($.props.preferences)).run(rollSeed(StoryStripsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(StoryStripsEvents.RequestedBack()),
    PickedAge: ($, { band }) =>
      $.evolve({ ...pickAge(band, savedMarks($.queries.progress), ladder), round: 0 }).run(
        ...cueIf($.props.preferences.sound, "blip")
      ),
    ClickedSpeak: ($) =>
      $.props.preferences.sound
        ? $.run(
            SpeakWords.make({
              delay: Duration.millis(config.speakDelayMs),
              words: lineFor(textFor($.props.preferences.language), $.model),
              language: $.props.preferences.language
            })
          )
        : $.model,
    ClickedPlay: ($) => {
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      const id = pickStory(StoryInfos, levelOf(session.level), $.model.seen, seededRandom($.model.seed))
      const model = begin({ ...$.model, ...session }, id, session.level)
      return $.set(model).run(
        ...cueIf($.props.preferences.sound, "pop"),
        markLevel(Game, session.level),
        ...sayLine($.props.preferences, voiceOf($.queries.voice), model)
      )
    },
    PickedStory: ($, { id }) => {
      const story = StoryInfos.find((info) => info.id === id)
      if (story === undefined) {
        return $.model
      }
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      const level = levelForStory(config.levels, story, session.level)
      const model = begin({ ...$.model, ...session }, id, level)
      return $.set(model).run(
        ...cueIf($.props.preferences.sound, "pop"),
        ...sayLine($.props.preferences, voiceOf($.queries.voice), model)
      )
    },
    ClickedStories: ($) => $.evolve({ phase: "pick", drawer: null, startOverOpen: false }),
    ClickedCard: ($, { panel }) =>
      $.model.phase !== "order"
        ? $.model
        : $.evolve({ selected: $.model.selected === panel ? null : panel }).run(
            ...cueIf($.props.preferences.sound, "blip")
          ),
    ClickedSlot: ($, { slot }) => {
      if ($.model.selected === null) {
        return $.model
      }
      const plan = tryPlace($, $.model.selected, slot)
      return $.set(plan.model).run(...plan.commands)
    },
    DroppedPanel: ($, { panel, slot }) => {
      if (slot === null) {
        return $.model
      }
      const plan = tryPlace($, panel, slot)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedHint: ($) =>
      $.model.phase !== "order"
        ? $.model
        : $.evolve({ hinted: true, hints: (hints) => hints + 1 }).run(...cueIf($.props.preferences.sound, "blip")),
    CompletedStoryWait: ($, { step, round }) => {
      if (round !== $.model.round) {
        return $.model
      }
      if (step === "wrong") {
        return $.evolve({ wrong: null })
      }
      if ($.model.phase !== "order") {
        return $.model
      }
      const drawing = { ...$.model, phase: "draw" as const, undoable: 0, strokes: 0 }
      return $.set(drawing).run(
        ...cueIf($.props.preferences.sound, "fanfare"),
        ...sayLine($.props.preferences, voiceOf($.queries.voice), drawing)
      )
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
    ClickedDrawDone: ($) => {
      if ($.model.phase !== "draw" || $.model.strokes === 0) {
        return $.model
      }
      const round = roundOf($.model)
      const text = textFor($.props.preferences.language)
      return $.run(
        FinishStoryStrip.make({
          pictureId: appPictureId(Game),
          name: storyName(text, $.model.storyId),
          storyId: $.model.storyId,
          blank: round.blank,
          slots: round.slots
        }).pipe(
          Command.match({
            onSuccess: ({ image, drawing, droppedOldest }) =>
              StoryStripsMessage.SucceededFinishStoryStrip({ image, drawing, droppedOldest }),
            onFailure: () => StoryStripsMessage.FailedFinishStoryStrip()
          })
        )
      )
    },
    SucceededFinishStoryStrip: ($, { image, drawing, droppedOldest }) => {
      const telling = {
        ...$.model,
        phase: "tell" as const,
        image,
        drawing,
        tell: 0,
        drawer: null,
        notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
      }
      return $.set(telling).run(
        ...cueIf($.props.preferences.sound, "pop"),
        ...sayLine($.props.preferences, voiceOf($.queries.voice), telling)
      )
    },
    FailedFinishStoryStrip: ($) =>
      $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    ClickedTellNext: ($) => {
      const telling = { ...$.model, tell: Math.min(roundOf($.model).slots - 1, $.model.tell + 1) }
      return $.set(telling).run(
        ...cueIf($.props.preferences.sound, "blip"),
        ...(telling.tellSelf ? [] : sayLine($.props.preferences, voiceOf($.queries.voice), telling))
      )
    },
    ClickedTellPrevious: ($) => {
      const telling = { ...$.model, tell: Math.max(0, $.model.tell - 1) }
      return $.set(telling).run(
        ...(telling.tellSelf ? [] : sayLine($.props.preferences, voiceOf($.queries.voice), telling))
      )
    },
    ToggledTellSelf: ($, { tellSelf }) => $.evolve({ tellSelf }).run(...cueIf($.props.preferences.sound, "blip")),
    ClickedTheEnd: ($) => {
      if ($.model.phase !== "tell") {
        return $.model
      }
      const result = roundResult($.model.misses, $.model.hints, config.rules)
      const climbed = finishRound($.model, savedMarks($.queries.progress), result, ladder)
      const finished = {
        ...$.model,
        ...climbed.session,
        phase: "finished" as const,
        change: climbed.move === "stay" ? ("same" as const) : climbed.move
      }
      return $.set(finished).run(
        Celebrate.make(),
        markLevel(Game, climbed.session.level),
        ...cueIf($.props.preferences.sound, "fanfare"),
        ...sayLine($.props.preferences, voiceOf($.queries.voice), finished)
      )
    },
    ClickedSaveStrip: ($) =>
      $.model.image === null
        ? $.model
        : $.run(
            SaveStoryStrip.make({
              name: storyName(textFor($.props.preferences.language), $.model.storyId),
              image: $.model.image
            }).pipe(
              Command.match({
                onSuccess: () => StoryStripsMessage.SucceededSaveStoryStrip(),
                onFailure: (error) => StoryStripsMessage.FailedSaveStoryStrip({ reason: error.reason })
              })
            )
          ),
    SucceededSaveStoryStrip: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
    FailedSaveStoryStrip: ($, { reason }) =>
      $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
    ClickedPrint: ($) => ($.model.image === null ? $.model : $.run(PrintImage.make({ image: $.model.image })))
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const ids = savedMarks(h.queries.progress)
    const band = sessionBand(model, ids, ladder)
    const voice =
      h.props.preferences.sound && h.props.preferences.voice && AsyncResult.getOrElse(h.queries.voice, () => false)
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    if (model.phase === "pick") {
      return PickScreen(h, model, band, sessionLevel(model, ids, ladder), text, voice)
    }
    const round = roundOf(model)
    switch (model.phase) {
      case "order":
        return OrderScreen(h, model, round, text, voice)
      case "draw":
        return DrawScreen(h, model, round, text, voice)
      case "tell":
        return TellScreen(h, model, round, text, voice)
      default:
        return FinishedScreen(h, model, round, text, voice, features)
    }
  }
})

export const StoryStripsPage = StoryStripsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(SquigglePadLayer, GameProgressLayer))
)
