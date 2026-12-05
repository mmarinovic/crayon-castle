import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import {
  CrayonPicker,
  DockButton,
  DockSwatch,
  FinishedPanel,
  PadAction,
  PadActions,
  PadDock
} from "../../../components/game-kit/pad-kit.ts"
import { PraiseLine, RailBlock, TipLine } from "../../../components/game-kit/rhythm-kit.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../../config.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { BeatPainterMessage } from "../beat-painter-message.ts"
import type { BeatPainterModel, Feedback } from "../beat-painter-message.ts"

type H = Html.H<BeatPainterMessage>

const config = AppConfig.beatPainter

export interface BeatView {
  readonly model: BeatPainterModel
  readonly level: number
  readonly bpm: number
  readonly text: Text
}

interface Speak {
  readonly label: string
  readonly message: BeatPainterMessage
}

export const feedbackLine = (text: Text, feedback: Feedback | null): string => {
  const lines = text.strings.games["beat-painter"]
  switch (feedback) {
    case "listen":
      return lines.listen
    case "steady":
      return lines.steady
    case "wobbly":
      return lines.wobbly
    case "quiet":
      return lines.quiet
    case "faster":
      return lines.faster
    case "slower":
      return lines.slower
    default:
      return lines.tapHint
  }
}

const tempoIcon = (bpm: number) => (bpm >= config.fastBpm ? "rabbit" : "turtle")

const levelLabel = (view: BeatView): string =>
  fill(view.text.strings.games["beat-painter"].level, { level: view.level })

const PhraseDots = (h: H, model: BeatPainterModel, text: Text) =>
  RoundDots(h, {
    look: "checks",
    done: model.phase === "playing" ? model.phrases : 0,
    total: config.phrases,
    label: fill(text.strings.games["beat-painter"].song, {
      done: Math.min(model.phrases + 1, config.phrases),
      total: config.phrases
    })
  })

export const BeatHeader = (h: H, view: BeatView) => {
  const { model, level, text } = view
  return h.div.class("flex items-center gap-2 min-w-0").children(
    h.div.class("flex-1 min-w-0 [&_h1]:truncate").children(
      GameHeader(h, {
        text,
        title: text.strings.apps["beat-painter"].name
      })
    ),
    model.phase !== "ready" &&
      h.div.class("hidden tall:flex").children(
        LevelMeter(h, {
          look: "badge",
          level,
          icon: tempoIcon(view.bpm),
          caption: String(level),
          label: levelLabel(view),
          bumped: model.bumped
        })
      )
  )
}

export const FinishedSide = (
  h: H,
  view: BeatView,
  can: { readonly save: boolean; readonly print: boolean },
  speak: Speak | undefined
) => {
  const { model, text } = view
  const lines = text.strings.games["beat-painter"]
  return [
    PraiseLine(h, model.blooms > 0 ? plural(text, lines.praise, model.blooms) : lines.painted, speak),
    FinishedPanel(
      h,
      {
        notice: model.notice,
        canSave: can.save,
        canPrint: can.print && model.finished !== null,
        again: lines.newPainting,
        keep: lines.anotherSong,
        onSave: BeatPainterMessage.ClickedSaveArt(),
        onPrint: BeatPainterMessage.ClickedPrintArt(),
        onAgain: BeatPainterMessage.ClickedNewPainting(),
        onKeep: BeatPainterMessage.ClickedAnotherSong()
      },
      text
    )
  ]
}

export const PaintingSide = (h: H, view: BeatView) => {
  const { model, level, text } = view
  return [
    h.div.class("flex items-center justify-between gap-2").children(
      LevelMeter(h, {
        look: "badge",
        level,
        icon: tempoIcon(view.bpm),
        caption: levelLabel(view),
        label: levelLabel(view),
        bumped: model.bumped
      }),
      PhraseDots(h, model, text)
    ),
    RailBlock(h, {
      label: text.strings.ui.crayons,
      children: [CrayonPicker(h, { ink: model.ink, onPick: (ink) => BeatPainterMessage.PickedCrayon({ ink }) }, text)]
    }),
    TipLine(h, text.strings.games["beat-painter"].together),
    PadActions(h, [
      PadAction(h, {
        icon: "undo",
        label: text.strings.ui.undo,
        message: BeatPainterMessage.ClickedUndo(),
        iconOnly: true,
        disabled: model.strokes === 0
      }),
      PadAction(h, {
        icon: "trash",
        label: text.strings.ui.startOver,
        message: BeatPainterMessage.ClickedStartOver(),
        iconOnly: true,
        disabled: model.strokes === 0
      }),
      PadAction(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: BeatPainterMessage.ClickedDone(),
        tone: "done",
        wide: true,
        disabled: model.strokes === 0
      })
    ])
  ]
}

export const PaintingDock = (h: H, model: BeatPainterModel, text: Text) =>
  PadDock(h, [
    DockSwatch(h, {
      ink: model.ink,
      label: text.strings.ui.changeColor,
      open: model.colorsOpen,
      message: BeatPainterMessage.OpenedColors()
    }),
    h.div.class("flex-1 min-w-0 flex justify-center").children(PhraseDots(h, model, text)),
    DockButton(h, {
      icon: "undo",
      label: text.strings.ui.undo,
      message: BeatPainterMessage.ClickedUndo(),
      disabled: model.strokes === 0
    }),
    DockButton(h, {
      icon: "check",
      label: text.strings.ui.done,
      message: BeatPainterMessage.ClickedDone(),
      tone: "done",
      disabled: model.strokes === 0
    })
  ])
