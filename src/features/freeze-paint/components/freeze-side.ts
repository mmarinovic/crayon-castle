import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import type { HostFeatures } from "../../../domain/host.ts"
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
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import type { Text } from "../../../i18n/text.ts"
import { FreezePaintMessage } from "../freeze-paint-message.ts"
import type { FreezePaintModel } from "../freeze-paint-message.ts"
import { strings } from "./cue-badge.ts"

type Speak = { readonly label: string; readonly message: FreezePaintMessage } | undefined
type Child = View.Content<FreezePaintMessage>

export const FinishedSide = (
  h: Html.H<FreezePaintMessage>,
  {
    model,
    praise,
    speak,
    features,
    text
  }: {
    readonly model: FreezePaintModel
    readonly praise: string
    readonly speak: Speak
    readonly features: HostFeatures
    readonly text: Text
  }
) => {
  const lines = strings(text)
  return [
    PraiseLine(h, praise, speak),
    FinishedPanel(
      h,
      {
        notice: model.notice,
        canSave: features.canSave,
        canPrint: features.canPrint && model.finished !== null,
        again: lines.newPainting,
        keep: lines.playAgain,
        onSave: FreezePaintMessage.ClickedSaveArt(),
        onPrint: FreezePaintMessage.ClickedPrintArt(),
        onAgain: FreezePaintMessage.ClickedNewPainting(),
        onKeep: FreezePaintMessage.ClickedPlayAgain()
      },
      text
    )
  ]
}

export const PlaySide = (
  h: Html.H<FreezePaintMessage>,
  {
    model,
    level,
    levelLabel,
    progress,
    text
  }: {
    readonly model: FreezePaintModel
    readonly level: number
    readonly levelLabel: string
    readonly progress: Child
    readonly text: Text
  }
) => [
  h.div.class("flex items-center justify-between gap-2").children(
    LevelMeter(h, {
      look: "badge",
      level,
      icon: "snowflake",
      caption: levelLabel,
      label: levelLabel,
      bumped: model.bumped
    }),
    progress
  ),
  RailBlock(h, {
    label: text.strings.ui.crayons,
    children: [CrayonPicker(h, { ink: model.ink, onPick: (ink) => FreezePaintMessage.PickedCrayon({ ink }) }, text)]
  }),
  TipLine(h, strings(text).together),
  PadActions(h, [
    PadAction(h, {
      icon: "undo",
      label: text.strings.ui.undo,
      message: FreezePaintMessage.ClickedUndo(),
      iconOnly: true,
      disabled: model.strokes === 0
    }),
    PadAction(h, {
      icon: "trash",
      label: text.strings.ui.startOver,
      message: FreezePaintMessage.ClickedStartOver(),
      iconOnly: true,
      disabled: model.strokes === 0
    }),
    PadAction(h, {
      icon: "check",
      label: text.strings.ui.done,
      message: FreezePaintMessage.ClickedDone(),
      tone: "done",
      wide: true,
      disabled: model.strokes === 0
    })
  ])
]

export const PlayDock = (h: Html.H<FreezePaintMessage>, model: FreezePaintModel, progress: Child, text: Text) => [
  PadDock(h, [
    DockSwatch(h, {
      ink: model.ink,
      label: text.strings.ui.changeColor,
      open: model.colorsOpen,
      message: FreezePaintMessage.OpenedColors()
    }),
    h.div.class("flex-1 min-w-0 flex justify-center").children(progress),
    DockButton(h, {
      icon: "undo",
      label: text.strings.ui.undo,
      message: FreezePaintMessage.ClickedUndo(),
      disabled: model.strokes === 0
    }),
    DockButton(h, {
      icon: "check",
      label: text.strings.ui.done,
      message: FreezePaintMessage.ClickedDone(),
      tone: "done",
      disabled: model.strokes === 0
    })
  ])
]
