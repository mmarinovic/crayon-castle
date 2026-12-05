import type { Html } from "@effect/ui/html"
import { IconButton } from "../../../components/game-kit/magic-controls.ts"
import { DockButton, DockTool, PadDock } from "../../../components/game-kit/pad-kit.ts"
import type { Text } from "../../../i18n/text.ts"
import { MusicPaintingMessage } from "../music-painting-message.ts"
import type { MusicPaintingModel } from "../music-painting-message.ts"
import { InstrumentFace, InstrumentSwatches, PlayButton, TempoButtons } from "./music-controls.ts"
import { SongsButton } from "./song-picker.ts"

type H = Html.H<MusicPaintingMessage>

const strings = (text: Text) => text.strings.games["music-painting"]

export const MusicSide = (h: H, model: MusicPaintingModel, text: Text) => [
  h.div.class("flex items-center gap-2.5 p-1").children(
    PlayButton(
      h,
      {
        playing: model.playing,
        invite: model.marks > 0 && !model.played,
        disabled: model.marks === 0 && !model.playing,
        message: MusicPaintingMessage.ClickedPlay()
      },
      text
    ),
    h.div
      .class("hidden tall:flex")
      .children(SongsButton(h, { wide: false, message: MusicPaintingMessage.ClickedSongs() }, text)),
    h.div.class("hidden tall:flex").children(
      TempoButtons(
        h,
        {
          tempo: model.tempo,
          wide: false,
          onPick: (tempo) => MusicPaintingMessage.PickedTempo({ tempo })
        },
        text
      )
    )
  ),
  h.div
    .class("flex p-1 tall:hidden")
    .children(SongsButton(h, { wide: true, message: MusicPaintingMessage.ClickedSongs() }, text)),
  h.div.class("flex p-1 tall:hidden").children(
    TempoButtons(
      h,
      {
        tempo: model.tempo,
        wide: true,
        onPick: (tempo) => MusicPaintingMessage.PickedTempo({ tempo })
      },
      text
    )
  ),
  InstrumentSwatches(
    h,
    {
      current: model.instrument,
      onPick: (instrument) => MusicPaintingMessage.PickedInstrument({ instrument })
    },
    text
  ),
  h.div.class("flex items-center gap-2 mt-auto px-1 tall:mt-0").children(
    h.span
      .class("flex-1 min-w-0 font-display text-[1.05rem] leading-tight text-pink")
      .children(model.marks > 0 && !model.played && strings(text).playHint),
    IconButton(h, {
      icon: "undo",
      label: text.strings.ui.undo,
      message: MusicPaintingMessage.ClickedUndo(),
      disabled: model.marks === 0
    }),
    IconButton(h, {
      icon: "trash",
      label: text.strings.ui.startOver,
      message: MusicPaintingMessage.ClickedStartOver(),
      disabled: model.marks === 0
    })
  ),
  model.notice !== null && h.p.class("m-0 text-muted").attr("role", "status").children(model.notice)
]

export const MusicDock = (h: H, model: MusicPaintingModel, text: Text) => [
  PadDock(h, [
    PlayButton(
      h,
      {
        playing: model.playing,
        invite: model.marks > 0 && !model.played,
        disabled: model.marks === 0 && !model.playing,
        message: MusicPaintingMessage.ClickedPlay()
      },
      text
    ),
    DockTool(h, {
      label: strings(text).instrumentNames[model.instrument],
      open: model.drawer === "tools",
      message: MusicPaintingMessage.OpenedDrawer({ drawer: "tools" }),
      children: [InstrumentFace(h, model.instrument)]
    }),
    SongsButton(h, { wide: false, message: MusicPaintingMessage.ClickedSongs() }, text),
    DockButton(h, {
      icon: "undo",
      label: text.strings.ui.undo,
      message: MusicPaintingMessage.ClickedUndo(),
      disabled: model.marks === 0
    }),
    DockButton(h, {
      icon: "trash",
      label: text.strings.ui.startOver,
      message: MusicPaintingMessage.ClickedStartOver(),
      disabled: model.marks === 0
    })
  ])
]
