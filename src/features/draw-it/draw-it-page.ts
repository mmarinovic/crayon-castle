import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import {
  ClearPad,
  FinishPadDrawing,
  SavePadDrawing,
  SymmetryPadLayer,
  UndoPadStroke
} from "../../commands/symmetry-pad.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { PanelButton } from "../../components/game-kit/brain-kit.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import {
  CrayonPicker,
  DockButton,
  DockSwatch,
  DrawerSwatches,
  FinishedPanel,
  PadAction,
  PadActions,
  PadDock,
  PadDrawerSheet,
  PadLayout,
  PadStage,
  SizePicker,
  StartOverDialog,
  startBrushSize,
  startInk
} from "../../components/game-kit/pad-kit.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../config.ts"
import type { DrawPrompt } from "../../constants/draw-it.ts"
import { appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { drawPromptById, drawPromptFor } from "../../engine/draw-it.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { FramedDrawing, PromptCard } from "./components/prompt-card.ts"
import { DrawItEvents, DrawItMessage, DrawItModel } from "./draw-it-message.ts"

const Game = "draw-it" as const
const config = AppConfig.drawIt
const ladder = config.ladder

export const currentPrompt = (model: DrawItModel, saved: ReadonlyArray<ProgressMark>): DrawPrompt =>
  (model.counted ? drawPromptById(model.recent.at(-1) ?? "") : undefined) ??
  drawPromptFor(sessionLevel(model, saved, ladder), model.seed, model.recent)

const askFor = (text: Text, prompt: DrawPrompt): string => {
  const s = text.strings.games[Game]
  return fill(s.ask, { name: s.prompts[prompt.id] })
}

const sayPrompt = (preferences: Preferences, prompt: DrawPrompt) =>
  preferences.voice
    ? [
        SpeakWords.make({
          words: askFor(textFor(preferences.language), prompt),
          language: preferences.language,
          delay: Duration.millis(config.speakDelayMs)
        })
      ]
    : []

const freshRound = {
  counted: false,
  undoable: 0,
  strokes: 0,
  startOverOpen: false,
  drawer: null,
  image: null,
  framed: false,
  notice: null
} as const

export const DrawItPageNoDeps = Html.component({
  name: "DrawItPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: DrawItModel,
  message: DrawItMessage,
  events: DrawItEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  },
  restore: (model) => ({ ...model, drawer: null, startOverOpen: false, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      ...freshRound,
      seed: 0,
      recent: [],
      round: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      ink: startInk($.props.preferences.ink),
      brushSize: startBrushSize($.props.preferences.brushSize)
    }).run(rollSeed(DrawItMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => {
      const prompt = currentPrompt({ ...$.model, ...freshRound, seed }, savedMarks($.queries.progress))
      return $.evolve({ ...freshRound, seed }).run(...sayPrompt($.props.preferences, prompt))
    },
    ClickedBack: ($) => $.emit(DrawItEvents.RequestedBack()),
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
      }).run(markLevel(Game, session.level), ClearPad.make(), ...cueIf($.props.preferences.sound, "pop"))
    },
    OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
    ClosedDrawer: ($) => $.evolve({ drawer: null }),
    PickedCrayon: ($, { ink }) => $.evolve({ ink, drawer: null }),
    PickedBrushSize: ($, { px }) => $.evolve({ brushSize: px, drawer: null }),
    ChangedPad: ($, { undoable, strokes }) => $.evolve({ undoable, strokes }),
    ClickedUndo: ($) => $.run(UndoPadStroke.make()),
    ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
    RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
    ClickedConfirmStartOver: ($) => $.evolve({ startOverOpen: false }).run(ClearPad.make()),
    ClickedDone: ($) => {
      const text = textFor($.props.preferences.language)
      const prompt = currentPrompt($.model, savedMarks($.queries.progress))
      return $.run(
        FinishPadDrawing.make({
          pictureId: appPictureId(Game),
          name: text.strings.games[Game].prompts[prompt.id]
        }).pipe(
          Command.match({
            onSuccess: ({ image, droppedOldest }) => DrawItMessage.SucceededFinishPadDrawing({ image, droppedOldest }),
            onFailure: () => DrawItMessage.FailedFinishPadDrawing()
          })
        )
      )
    },
    SucceededFinishPadDrawing: ($, { image, droppedOldest }) => {
      const notice = droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
      if ($.model.counted) {
        return $.evolve({ image, framed: true, notice }).run(...cueIf($.props.preferences.sound, "pop"))
      }
      const saved = savedMarks($.queries.progress)
      const prompt = currentPrompt($.model, saved)
      const played = finishRound($.model, saved, judgeRound(0, ladder), ladder)
      return $.evolve({
        ...played.session,
        image,
        framed: true,
        notice,
        counted: true,
        recent: [...$.model.recent, prompt.id].slice(-config.rememberRecent),
        round: $.model.round + 1,
        bumped: played.move === "up"
      }).run(...markLevelUp(Game, played), Celebrate.make({}), ...cueIf($.props.preferences.sound, "fanfare"))
    },
    FailedFinishPadDrawing: ($) =>
      $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    ClickedSaveDrawing: ($) => {
      const prompt = currentPrompt($.model, savedMarks($.queries.progress))
      return $.run(
        SavePadDrawing.make({
          name: textFor($.props.preferences.language).strings.games[Game].prompts[prompt.id]
        }).pipe(
          Command.match({
            onSuccess: () => DrawItMessage.SucceededSavePadDrawing(),
            onFailure: (error) => DrawItMessage.FailedSavePadDrawing({ reason: error.reason })
          })
        )
      )
    },
    SucceededSavePadDrawing: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
    FailedSavePadDrawing: ($, { reason }) =>
      $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
    ClickedPrintDrawing: ($) => ($.model.image === null ? $.model : $.run(PrintImage.make({ image: $.model.image }))),
    ClickedNext: ($) => {
      if ($.model.round >= config.roundsPerSession) {
        return $.evolve({ framed: false, finished: true, drawer: null })
      }
      const next = { ...$.model, ...freshRound, seed: nextSeed($.model.seed), bumped: false }
      return $.evolve(next).run(
        ClearPad.make(),
        ...sayPrompt($.props.preferences, currentPrompt(next, savedMarks($.queries.progress)))
      )
    },
    ClickedKeepDrawing: ($) => $.evolve({ framed: false, notice: null }),
    ClickedAgain: ($) => {
      const next = { ...$.model, ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false }
      return $.evolve(next).run(
        ClearPad.make(),
        ...sayPrompt($.props.preferences, currentPrompt(next, savedMarks($.queries.progress)))
      )
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = text.strings.games[Game]
    const ui = text.strings.ui
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    const level = sessionLevel(model, saved, ladder)
    const prompt = currentPrompt(model, saved)
    const name = s.prompts[prompt.id]
    const ask = askFor(text, prompt)
    const rounds = RoundDots(h, {
      look: "checks",
      done: model.round,
      total: config.roundsPerSession,
      label: fill(s.rounds, { done: model.round, total: config.roundsPerSession })
    })
    const header = [
      h.div
        .key("head")
        .class("flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0 compact:gap-x-2")
        .children(
          h.div
            .key("title")
            .class(titleFit)
            .children(
              GameHeader(h, {
                text,
                title: text.strings.apps[Game].name,
                speak: { text: ask, preferences: h.props.preferences }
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
            toggle: DrawItMessage.ToggledAge(),
            pick: (band) => DrawItMessage.PickedAge({ band })
          })
        )
    ]
    const stage = [
      PadStage(h, {
        settings: { _tag: "Free", ink: model.ink, brushSize: model.brushSize },
        label: fill(s.board, { name }),
        onChange: ({ undoable, strokes }) => DrawItMessage.ChangedPad({ undoable, strokes }),
        overlay: [
          model.framed &&
            model.image !== null &&
            FramedDrawing(h, { image: model.image, prompt, caption: fill(s.framed, { name }) })
        ]
      }),
      model.finished &&
        FinishCard(h, {
          look: "spotlight",
          title: s.finished,
          art: [
            h.span
              .key("art")
              .class("block size-16 motion-safe:animate-bounce narrow:size-12")
              .children(Icon(h, "easel", "size-full"))
          ],
          actions: [
            PanelButton(h, {
              icon: "play",
              label: s.again,
              message: DrawItMessage.ClickedAgain(),
              tone: "primary",
              big: true
            }),
            PanelButton(h, {
              icon: "grid",
              label: s.done,
              message: DrawItMessage.ClickedBack(),
              tone: "done",
              big: true
            })
          ]
        })
    ]
    const side = model.finished
      ? [rounds]
      : model.framed
        ? [
            FinishedPanel(
              h,
              {
                notice: model.notice ?? (model.bumped ? s.levelUp : null),
                canSave: features.canSave,
                canPrint: features.canPrint,
                again: model.round >= config.roundsPerSession ? s.allDrawn : s.next,
                keep: s.keepDrawing,
                onSave: DrawItMessage.ClickedSaveDrawing(),
                onPrint: DrawItMessage.ClickedPrintDrawing(),
                onAgain: DrawItMessage.ClickedNext(),
                onKeep: DrawItMessage.ClickedKeepDrawing()
              },
              text
            ),
            rounds
          ]
        : [
            !loading && PromptCard(h, { prompt, ask }),
            CrayonPicker(h, { ink: model.ink, onPick: (ink) => DrawItMessage.PickedCrayon({ ink }) }, text),
            SizePicker(
              h,
              {
                label: ui.brush,
                current: model.brushSize,
                onPick: (px) => DrawItMessage.PickedBrushSize({ px })
              },
              text
            ),
            PadActions(h, [
              PadAction(h, {
                icon: "undo",
                label: ui.undo,
                message: DrawItMessage.ClickedUndo(),
                iconOnly: true,
                disabled: model.undoable === 0
              }),
              PadAction(h, {
                icon: "trash",
                label: ui.startOver,
                message: DrawItMessage.ClickedStartOver(),
                iconOnly: true,
                disabled: model.strokes === 0
              }),
              PadAction(h, {
                icon: "check",
                label: ui.done,
                message: DrawItMessage.ClickedDone(),
                tone: "done",
                wide: true,
                disabled: model.strokes === 0
              })
            ]),
            model.notice !== null && h.p.class("m-0 text-muted").attr("role", "status").children(model.notice),
            rounds
          ]
    const dock =
      model.framed || model.finished
        ? undefined
        : [
            !loading && PromptCard(h, { prompt, ask }),
            PadDock(h, [
              DockSwatch(h, {
                ink: model.ink,
                label: ui.changeColor,
                open: model.drawer === "colors",
                message: DrawItMessage.OpenedDrawer({ drawer: "colors" })
              }),
              DockButton(h, {
                icon: "undo",
                label: ui.undo,
                message: DrawItMessage.ClickedUndo(),
                disabled: model.undoable === 0
              }),
              DockButton(h, {
                icon: "trash",
                label: ui.startOver,
                message: DrawItMessage.ClickedStartOver(),
                disabled: model.strokes === 0
              }),
              DockButton(h, {
                icon: "check",
                label: ui.done,
                message: DrawItMessage.ClickedDone(),
                tone: "done",
                grow: true,
                disabled: model.strokes === 0
              })
            ])
          ]
    return h.main.children(
      PadLayout(h, { header, stage, side, dock, aspect: 1 }),
      PadDrawerSheet(
        h,
        {
          open: model.drawer !== null && !model.framed,
          title: ui.crayons,
          onClose: DrawItMessage.ClosedDrawer(),
          children: [
            DrawerSwatches(h, { ink: model.ink, onPick: (ink) => DrawItMessage.PickedCrayon({ ink }) }, text),
            SizePicker(
              h,
              {
                key: "drawer-sizes",
                label: ui.brush,
                current: model.brushSize,
                onPick: (px) => DrawItMessage.PickedBrushSize({ px })
              },
              text
            )
          ]
        },
        text
      ),
      StartOverDialog(
        h,
        {
          open: model.startOverOpen,
          body: s.startOverBody,
          onOpen: DrawItMessage.ClickedStartOver(),
          onClose: DrawItMessage.RequestedCloseStartOver(),
          onConfirm: DrawItMessage.ClickedConfirmStartOver()
        },
        text
      )
    )
  }
})

export const DrawItPage = DrawItPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer, SymmetryPadLayer))
)
