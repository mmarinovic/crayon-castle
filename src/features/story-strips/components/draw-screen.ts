import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import {
  CrayonPicker,
  DockButton,
  DockSwatch,
  DockTool,
  DrawerRow,
  DrawerSwatches,
  PadAction,
  PadActions,
  PadDock,
  PadDrawerSheet,
  PadLayout,
  SizePicker,
  StartOverDialog
} from "../../../components/game-kit/pad-kit.ts"
import { SquiggleStage, StageChip } from "../../../components/game-kit/squiggle-stage.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, StoryStripsMessage } from "../story-strips-message.ts"
import type { Round, StoryStripsModel } from "../story-strips-message.ts"
import { Header, SpeakerButton } from "./story-header.ts"
import { StoryScene } from "./story-scene.ts"

type H = Html.H<StoryStripsMessage>

const MiniStrip = (h: H, round: Round) =>
  h.div
    .class(`flex justify-center gap-1.5 max-w-full p-1.5 ${ui.tile}`)
    .attr("aria-hidden", "true")
    .children(
      Array.from({ length: round.slots }, (_, slot) => {
        const scene = slot === round.blank ? undefined : round.story.panels[slot]
        return h.div
          .key(`mini-${slot}`)
          .class(
            "flex-none aspect-square max-w-16 overflow-hidden rounded-[10px] border-2 border-ink compact:max-w-[76px]",
            scene === undefined ? "grid place-items-center border-dashed border-grape bg-cream text-grape" : "bg-white"
          )
          .style({ width: `calc((100vw - ${56 + (round.slots - 1) * 6}px) / ${round.slots})` })
          .children(scene === undefined ? Icon(h, "pen", "size-6") : StoryScene(h, scene))
      })
    )

export const DrawScreen = (h: H, model: StoryStripsModel, round: Round, text: Text, voice: boolean) => {
  const strings = text.strings.games[Game]
  const prompt = round.missing === "next" ? strings.drawNext : strings.drawMiddle
  return h.main.children(
    PadLayout(h, {
      header: [Header(h, text, voice && SpeakerButton(h, strings.speak, StoryStripsMessage.ClickedSpeak()))],
      stage: [
        h.div.class("flex flex-col items-center gap-2 size-full min-h-0").children(
          MiniStrip(h, round),
          h.div.class("relative flex-1 min-h-0 w-full grid place-items-center @container-size").children(
            SquiggleStage(h, {
              settings: { ink: model.ink, brushSize: model.brushSize, drawing: true, square: true, offer: null },
              label: strings.board,
              onChange: ({ undoable, strokes }) => StoryStripsMessage.ChangedPad({ undoable, strokes }),
              overlay: [
                model.strokes === 0 &&
                  StageChip(h, {
                    place: "top",
                    children: [
                      Icon(h, "pen", "flex-none size-6"),
                      prompt,
                      voice && SpeakerButton(h, strings.speak, StoryStripsMessage.ClickedSpeak())
                    ]
                  })
              ]
            })
          )
        )
      ],
      side: [
        h.p
          .class("m-0 flex items-center gap-2 font-display text-[1.35rem] leading-tight")
          .children(Icon(h, "pen", "size-6"), prompt),
        CrayonPicker(h, { ink: model.ink, onPick: (ink) => StoryStripsMessage.PickedCrayon({ ink }) }, text),
        SizePicker(
          h,
          {
            label: text.strings.ui.brush,
            current: model.brushSize,
            onPick: (px) => StoryStripsMessage.PickedBrushSize({ px })
          },
          text
        ),
        PadActions(h, [
          PadAction(h, {
            icon: "undo",
            label: text.strings.ui.undo,
            message: StoryStripsMessage.ClickedUndo(),
            iconOnly: true,
            disabled: model.undoable === 0
          }),
          PadAction(h, {
            icon: "trash",
            label: text.strings.ui.startOver,
            message: StoryStripsMessage.ClickedStartOver(),
            iconOnly: true,
            disabled: model.strokes === 0
          }),
          PadAction(h, {
            icon: "check",
            label: text.strings.ui.done,
            message: StoryStripsMessage.ClickedDrawDone(),
            tone: "done",
            wide: true,
            disabled: model.strokes === 0
          })
        ]),
        model.notice !== null && h.p.class("m-0 text-muted").attr("role", "status").children(model.notice)
      ],
      dock: [
        PadDock(h, [
          DockSwatch(h, {
            ink: model.ink,
            label: text.strings.ui.changeColor,
            open: model.drawer === "colors",
            message: StoryStripsMessage.OpenedDrawer({ drawer: "colors" })
          }),
          DockTool(h, {
            label: text.strings.ui.changeTool,
            open: model.drawer === "tools",
            message: StoryStripsMessage.OpenedDrawer({ drawer: "tools" }),
            children: [
              h.i.class("block rounded-full bg-ink").style({
                width: `${Math.max(6, Math.round(model.brushSize / 2.2))}px`,
                height: `${Math.max(6, Math.round(model.brushSize / 2.2))}px`
              })
            ]
          }),
          DockButton(h, {
            icon: "undo",
            label: text.strings.ui.undo,
            message: StoryStripsMessage.ClickedUndo(),
            disabled: model.undoable === 0
          }),
          DockButton(h, {
            icon: "trash",
            label: text.strings.ui.startOver,
            message: StoryStripsMessage.ClickedStartOver(),
            disabled: model.strokes === 0
          }),
          DockButton(h, {
            icon: "check",
            label: text.strings.ui.done,
            message: StoryStripsMessage.ClickedDrawDone(),
            tone: "done",
            grow: true,
            disabled: model.strokes === 0
          })
        ])
      ]
    }),
    PadDrawerSheet(
      h,
      {
        open: model.drawer !== null,
        title: model.drawer === "tools" ? text.strings.ui.changeTool : text.strings.ui.crayons,
        onClose: StoryStripsMessage.ClosedDrawer(),
        children:
          model.drawer === "tools"
            ? [
                DrawerRow(h, {
                  label: text.strings.ui.brush,
                  children: [
                    SizePicker(
                      h,
                      {
                        key: "drawer-sizes",
                        label: text.strings.ui.brush,
                        current: model.brushSize,
                        onPick: (px) => StoryStripsMessage.PickedBrushSize({ px })
                      },
                      text
                    )
                  ]
                })
              ]
            : [DrawerSwatches(h, { ink: model.ink, onPick: (ink) => StoryStripsMessage.PickedCrayon({ ink }) }, text)]
      },
      text
    ),
    StartOverDialog(
      h,
      {
        open: model.startOverOpen,
        body: strings.startOverBody,
        onOpen: StoryStripsMessage.ClickedStartOver(),
        onClose: StoryStripsMessage.RequestedCloseStartOver(),
        onConfirm: StoryStripsMessage.ClickedConfirmStartOver()
      },
      text
    )
  )
}
