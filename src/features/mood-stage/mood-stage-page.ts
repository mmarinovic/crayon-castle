import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { SaveSneakyMoodAgeBand, SneakyMoodAgeBandLayer } from "../../commands/save-sneaky-mood-age-band.ts"
import { AppConfig } from "../../config.ts"
import { SceneStarts } from "../../constants/mood-stage.ts"
import { SaveFailed } from "../../domain/errors.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  composeStage,
  fitPick,
  harmonize,
  layerOfPart,
  moodAfter,
  moodOf,
  nextScene,
  paintPick,
  pickColor,
  pickForPart,
  snapScript,
  stageSvg
} from "../../engine/mood-stage.ts"
import { StairOutcomes } from "../../engine/sneaky-shades.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import type { AgeBand } from "../../domain/age-band.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { loadImage } from "../../platform/images.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { GetSneakyMoodAgeBand, withRememberedAge } from "../../queries/get-sneaky-mood-age-band.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { Host } from "../../services/host.ts"
import { MoodStageMusic } from "../../services/mood-stage-music.ts"
import { FinishedPanel, PadLayout } from "../../components/game-kit/pad-kit.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed } from "../../engine/random.ts"
import { exportFile, galleryImage, saveToGallery } from "../../commands/save-artwork.ts"
import { Mood, MoodStageMessage, MoodStageModel, lookOf } from "./mood-stage-message.ts"
import { MoodHeader } from "./components/mood-header.ts"
import { ScenePicker } from "./components/scene-picker.ts"
import { StageBoard } from "./components/stage-board.ts"
import { StageControls } from "./components/stage-controls.ts"

const Game = "mood-stage" as const
const config = AppConfig.moodStage
const ladder = config.ladder

const svgCanvas = (svg: string, size: number) =>
  loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`).pipe(
    Effect.map((image) => {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = size
      canvas.getContext("2d")?.drawImage(image, 0, 0, size, size)
      return canvas
    })
  )

class FinishMoodStage extends Command.Service<FinishMoodStage>()("think/FinishMoodStage", {
  args: { svg: Schema.String, name: Schema.String },
  success: MoodStageMessage,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return ({ svg, name }) =>
        Effect.gen(function* () {
          const canvas = yield* svgCanvas(svg, config.imageSize)
          return yield* saveToGallery(gallery, { pictureId: appPictureId(Game), name, image: galleryImage(canvas) })
        }).pipe(
          Effect.match({
            onSuccess: ({ image, droppedOldest }) =>
              MoodStageMessage.SucceededFinishMoodStage({ image, droppedOldest }),
            onFailure: () => MoodStageMessage.FailedFinishMoodStage()
          })
        )
    })
  )
}

class SaveMoodStage extends Command.Service<SaveMoodStage>()("think/SaveMoodStage", {
  args: { svg: Schema.String, name: Schema.String },
  success: MoodStageMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return ({ svg, name }) =>
        svgCanvas(svg, config.imageSize).pipe(
          Effect.mapError(() => new SaveFailed({ reason: "unavailable" })),
          Effect.flatMap((canvas) => exportFile(host, canvas, name)),
          Effect.match({
            onSuccess: () => MoodStageMessage.SucceededSaveMoodStage(),
            onFailure: (error) => MoodStageMessage.FailedSaveMoodStage({ reason: error.reason })
          })
        )
    })
  )
}

class PlayMoodPhrase extends Command.Service<PlayMoodPhrase>()("think/PlayMoodPhrase", {
  args: { mood: Mood }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const music = yield* MoodStageMusic
      return ({ mood }) => music.phrase(mood)
    })
  )
}

const WaitForStoryStep = Command.make("WaitForStoryStep", { args: { index: Schema.Number } }, ({ index }) =>
  Effect.sleep(Duration.millis(config.scriptStepMs)).pipe(Effect.as(MoodStageMessage.CompletedStoryStep({ index })))
)

const Playing = (
  h: Html.H<MoodStageMessage>,
  model: MoodStageModel,
  band: AgeBand,
  level: number,
  text: Text,
  canSave: boolean,
  canPrint: boolean,
  sound: boolean,
  preferences: Preferences
) => {
  const s = text.strings.games[Game]
  return h.main.children(
    PadLayout(h, {
      aspect: 1,
      header: [MoodHeader(h, model, band, text, preferences)],
      stage: [StageBoard(h, model, text, sound)],
      side: model.finishedOpen
        ? [
            FinishedPanel(
              h,
              {
                notice: model.notice,
                canSave,
                canPrint,
                again: s.again,
                keep: s.keep,
                onSave: MoodStageMessage.ClickedSaveStage(),
                onPrint: MoodStageMessage.ClickedPrintStage(),
                onAgain: MoodStageMessage.ClickedNewShow(),
                onKeep: MoodStageMessage.ClickedKeepPainting()
              },
              text
            )
          ]
        : StageControls(h, model, level, text)
    })
  )
}

const svgOf = (model: MoodStageModel): string =>
  stageSvg(composeStage(lookOf(model), config.depthMix), config.imageSize)

const fresh = {
  changes: 0,
  playing: null,
  finishedOpen: false,
  finished: null,
  notice: null,
  unlocked: false,
  script: []
} as const

export const MoodStagePageNoDeps = Html.component({
  name: "MoodStagePage",
  props: Schema.Struct({ preferences: Preferences }),
  model: MoodStageModel,
  message: MoodStageMessage,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    band: { query: GetSneakyMoodAgeBand, args: () => ({ game: Game }) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  },
  restore: (model) => ({ ...model, ageOpen: false, playing: null, unlocked: false })
}).make({
  init: ($) =>
    $.set({
      ...fresh,
      screen: "pick",
      scene: "harbor",
      mood: moodOf(0),
      colors: SceneStarts.harbor,
      time: config.sceneTimes.harbor,
      depth: false,
      harmony: "free",
      layer: "sky",
      ...newLevelSession,
      ageOpen: false,
      faceKey: 0,
      seed: 0
    }).run(rollSeed(MoodStageMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed, mood: moodOf(seed) }),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...session,
        ageOpen: false,
        layer: fitPick($.model.layer, session.level),
        unlocked: false
      }).run(SaveSneakyMoodAgeBand.make({ game: Game, band }))
    },
    PickedScene: ($, { scene }) => {
      const session = startSession(withRememberedAge($.model, $.queries.band), savedMarks($.queries.progress), ladder)
      const seed = nextSeed($.model.seed)
      const mood = moodAfter($.model.mood, seed)
      return $.evolve({
        ...fresh,
        screen: "play",
        scene,
        colors: SceneStarts[scene],
        time: config.sceneTimes[scene],
        depth: false,
        harmony: "free",
        ...session,
        layer: fitPick("sky", session.level),
        mood,
        seed,
        faceKey: $.model.faceKey + 1,
        ageOpen: false
      }).run(...($.props.preferences.sound ? [PlayMoodPhrase.make({ mood })] : []))
    },
    ClickedAllScenes: ($) => $.evolve({ screen: "pick", playing: null, finishedOpen: false, ageOpen: false }),
    PickedLayer: ($, { layer }) =>
      $.evolve({ layer, unlocked: false }).run(...cueIf($.props.preferences.sound, "blip")),
    PickedColor: ($, { color }) =>
      $.evolve({
        colors: paintPick(
          $.model.colors,
          $.model.layer,
          color,
          $.model.harmony,
          sessionLevel(withRememberedAge($.model, $.queries.band), savedMarks($.queries.progress), ladder),
          config.harmonySpread
        ),
        changes: $.model.changes + 1,
        unlocked: false,
        notice: null
      }).run(...cueIf($.props.preferences.sound, "blip")),
    TappedStage: ($, { key }) => {
      const part = layerOfPart($.model.scene, key)
      if (part === null) {
        return $.model
      }
      const level = sessionLevel(withRememberedAge($.model, $.queries.band), savedMarks($.queries.progress), ladder)
      const layer = pickForPart(part, level)
      if (layer === null) {
        return $.model
      }
      const color = $.model.layer === layer ? null : pickColor($.model.colors, $.model.layer)
      return $.evolve({
        layer,
        colors:
          color === null
            ? $.model.colors
            : paintPick($.model.colors, layer, color, $.model.harmony, level, config.harmonySpread),
        changes: $.model.changes + (color === null ? 0 : 1),
        unlocked: false
      }).run(...cueIf($.props.preferences.sound, "pop"))
    },
    MovedTime: ($, { time }) => $.evolve({ time, unlocked: false }),
    ReleasedTime: ($, { time }) => $.evolve({ time, changes: $.model.changes + 1 }),
    PickedHarmony: ($, { harmony }) => {
      const recolored =
        harmony === "free" || $.model.layer === "world"
          ? $.model.colors
          : harmonize($.model.colors, $.model.layer, $.model.colors[$.model.layer], harmony, config.harmonySpread)
      return $.evolve({ harmony, colors: recolored, changes: $.model.changes + 1 }).run(
        ...cueIf($.props.preferences.sound, "blip")
      )
    },
    ToggledDepth: ($) =>
      $.evolve({ depth: !$.model.depth, changes: $.model.changes + 1 }).run(
        ...cueIf($.props.preferences.sound, "blip")
      ),
    ClickedFace: ($) =>
      $.evolve({ faceKey: $.model.faceKey + 1 }).run(
        ...($.props.preferences.sound ? [PlayMoodPhrase.make({ mood: $.model.mood })] : [])
      ),
    ClickedNewMood: ($) => {
      const seed = nextSeed($.model.seed)
      const mood = moodAfter($.model.mood, seed)
      return $.evolve({ mood, seed, faceKey: $.model.faceKey + 1, unlocked: false }).run(
        ...($.props.preferences.sound ? [PlayMoodPhrase.make({ mood })] : [])
      )
    },
    ClickedSnap: ($) => {
      const script = snapScript($.model.script, lookOf($.model), config.scriptPanels)
      return $.evolve({ script }).run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedPlayStory: ($) =>
      $.model.script.length === 0 ? $.model : $.evolve({ playing: 0 }).run(WaitForStoryStep.make({ index: 0 })),
    ClickedStopStory: ($) => $.evolve({ playing: null }),
    CompletedStoryStep: ($, { index }) => {
      if ($.model.playing !== index) {
        return $.model
      }
      const next = index + 1
      return next >= $.model.script.length
        ? $.evolve({ playing: null })
        : $.evolve({ playing: next }).run(WaitForStoryStep.make({ index: next }))
    },
    ClickedDone: ($) =>
      $.evolve({ playing: null }).run(
        FinishMoodStage.make({
          svg: svgOf($.model),
          name: textFor($.props.preferences.language).strings.apps[Game].name
        })
      ),
    SucceededFinishMoodStage: ($, { image, droppedOldest }) => {
      const text = textFor($.props.preferences.language)
      const played = finishRound(
        withRememberedAge($.model, $.queries.band),
        savedMarks($.queries.progress),
        StairOutcomes[$.model.changes >= config.minChanges ? "success" : "struggle"],
        ladder
      )
      return $.evolve({
        ...played.session,
        finished: image,
        finishedOpen: true,
        notice: droppedOldest ? text.strings.ui.galleryFull : null,
        unlocked: played.move === "up",
        layer: fitPick($.model.layer, played.session.level)
      }).run(Celebrate.make(), markLevel(Game, played.session.level), ...cueIf($.props.preferences.sound, "fanfare"))
    },
    FailedFinishMoodStage: ($) =>
      $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    ClickedSaveStage: ($) =>
      $.run(
        SaveMoodStage.make({ svg: svgOf($.model), name: textFor($.props.preferences.language).strings.apps[Game].name })
      ),
    SucceededSaveMoodStage: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
    FailedSaveMoodStage: ($, { reason }) =>
      $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
    ClickedPrintStage: ($) =>
      $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
    ClickedNewShow: ($) => {
      const seed = nextSeed($.model.seed)
      const scene = nextScene($.model.scene)
      const mood = moodAfter($.model.mood, seed)
      return $.evolve({
        ...fresh,
        scene,
        colors: SceneStarts[scene],
        time: config.sceneTimes[scene],
        depth: false,
        harmony: "free",
        mood,
        seed,
        faceKey: $.model.faceKey + 1,
        unlocked: $.model.unlocked
      }).run(...($.props.preferences.sound ? [PlayMoodPhrase.make({ mood })] : []))
    },
    ClickedKeepPainting: ($) => $.evolve({ finishedOpen: false, notice: null, changes: 0 })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const session = withRememberedAge(model, h.queries.band)
    const progress = savedMarks(h.queries.progress)
    const band = sessionBand(session, progress, ladder)
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    return model.screen === "pick"
      ? ScenePicker(h, model, band, text, h.props.preferences)
      : Playing(
          h,
          model,
          band,
          sessionLevel(session, progress, ladder),
          text,
          features.canSave,
          features.canPrint,
          h.props.preferences.sound,
          h.props.preferences
        )
  }
})

export const MoodStagePage = MoodStagePageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      FinishMoodStage.layer,
      SaveMoodStage.layer,
      PlayMoodPhrase.layer,
      PlayCue.layer,
      PrintImage.layer,
      GetHostFeatures.layer,
      GameProgressLayer,
      SneakyMoodAgeBandLayer
    ).pipe(Layer.provideMerge(MoodStageMusic.layerWebAudio))
  )
)
