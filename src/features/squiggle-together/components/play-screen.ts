import { GameHeader } from "../../../components/game-header.ts"
import {
  CrayonPicker,
  DockButton,
  DockSpacer,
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
import { SquiggleStage } from "../../../components/game-kit/squiggle-stage.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import { otherPlayer } from "../../../engine/squiggle-together.ts"
import type { Text } from "../../../i18n/text.ts"
import type { SquiggleSettings } from "../../../services/squiggle-pads.ts"
import { Game, SquiggleTogetherMessage } from "../squiggle-together-message.ts"
import type { H, SquiggleTogetherModel } from "../squiggle-together-message.ts"
import { FinishedSide } from "./finished-side.ts"
import { PlayerToken } from "./player-token.ts"
import { SpeakButton, TipLine } from "./speak-buttons.ts"
import { tipFor } from "./squiggle-lines.ts"
import { StageOverlay } from "./stage-overlay.ts"
import { TalkPanel } from "./talk-panel.ts"
import { TurnCard } from "./turn-card.ts"

export const PlayScreen = (
  h: H,
  model: SquiggleTogetherModel,
  band: AgeBand,
  text: Text,
  voice: boolean,
  features: { readonly canSave: boolean; readonly canPrint: boolean },
  settings: SquiggleSettings
) => {
  const strings = text.strings.games[Game]
  const drawing = model.phase === "picture"
  const squiggling = model.phase === "squiggle"
  const side = (() => {
    switch (model.phase) {
      case "squiggle":
        return [
          TurnCard(h, model, text),
          PadActions(h, [
            PadAction(h, {
              icon: "undo",
              label: text.strings.ui.undo,
              message: SquiggleTogetherMessage.ClickedUndo(),
              iconOnly: true,
              disabled: model.undoable === 0
            }),
            PadAction(h, {
              icon: "trash",
              label: text.strings.ui.startOver,
              message: SquiggleTogetherMessage.ClickedStartOver(),
              iconOnly: true,
              disabled: model.strokes === 0
            }),
            PadAction(h, {
              icon: "players",
              label: strings.pass,
              message: SquiggleTogetherMessage.ClickedPass(),
              tone: "done",
              wide: true,
              disabled: model.strokes === 0,
              glow: model.strokes > 0
            })
          ])
        ]
      case "handover":
        return [TurnCard(h, model, text)]
      case "picture":
        return [
          TurnCard(h, model, text),
          CrayonPicker(h, { ink: model.ink, onPick: (ink) => SquiggleTogetherMessage.PickedCrayon({ ink }) }, text),
          SizePicker(
            h,
            {
              label: text.strings.ui.brush,
              current: model.brushSize,
              onPick: (px) => SquiggleTogetherMessage.PickedBrushSize({ px })
            },
            text
          ),
          PadActions(h, [
            PadAction(h, {
              icon: "undo",
              label: text.strings.ui.undo,
              message: SquiggleTogetherMessage.ClickedUndo(),
              iconOnly: true,
              disabled: model.undoable === 0
            }),
            model.mode === "solo" &&
              PadAction(h, {
                icon: "squiggle",
                label: strings.newSquiggle,
                message: SquiggleTogetherMessage.ClickedNewSquiggle(),
                iconOnly: true
              }),
            PadAction(h, {
              icon: "trash",
              label: text.strings.ui.startOver,
              message: SquiggleTogetherMessage.ClickedStartOver(),
              iconOnly: true,
              disabled: model.strokes === 0
            }),
            PadAction(h, {
              icon: "check",
              label: text.strings.ui.done,
              message: SquiggleTogetherMessage.ClickedPictureDone(),
              tone: "done",
              wide: true,
              disabled: model.strokes === 0
            })
          ])
        ]
      case "talk":
        return [TalkPanel(h, model, text, voice)]
      default:
        return [FinishedSide(h, model, text, features.canSave, features.canPrint)]
    }
  })()
  const dock = squiggling
    ? [
        PadDock(h, [
          model.mode === "together" && PlayerToken(h, model.squiggler, "small"),
          DockSpacer(h),
          DockButton(h, {
            icon: "undo",
            label: text.strings.ui.undo,
            message: SquiggleTogetherMessage.ClickedUndo(),
            disabled: model.undoable === 0
          }),
          DockButton(h, {
            icon: "trash",
            label: text.strings.ui.startOver,
            message: SquiggleTogetherMessage.ClickedStartOver(),
            disabled: model.strokes === 0
          }),
          DockButton(h, {
            icon: "players",
            label: strings.pass,
            message: SquiggleTogetherMessage.ClickedPass(),
            tone: "done",
            grow: true,
            disabled: model.strokes === 0,
            glow: model.strokes > 0
          })
        ])
      ]
    : model.phase === "handover"
      ? [
          PadDock(h, [
            PlayerToken(h, otherPlayer(model.squiggler), "small"),
            DockButton(h, {
              icon: "check",
              label: strings.ready,
              message: SquiggleTogetherMessage.ClickedReady(),
              tone: "done",
              grow: true
            })
          ])
        ]
      : drawing
        ? [
            PadDock(h, [
              DockSwatch(h, {
                ink: model.ink,
                label: text.strings.ui.changeColor,
                open: model.drawer === "colors",
                message: SquiggleTogetherMessage.OpenedDrawer({ drawer: "colors" })
              }),
              DockTool(h, {
                label: text.strings.ui.changeTool,
                open: model.drawer === "tools",
                message: SquiggleTogetherMessage.OpenedDrawer({ drawer: "tools" }),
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
                message: SquiggleTogetherMessage.ClickedUndo(),
                disabled: model.undoable === 0
              }),
              model.mode === "solo"
                ? DockButton(h, {
                    icon: "squiggle",
                    label: strings.newSquiggle,
                    message: SquiggleTogetherMessage.ClickedNewSquiggle()
                  })
                : DockButton(h, {
                    icon: "trash",
                    label: text.strings.ui.startOver,
                    message: SquiggleTogetherMessage.ClickedStartOver(),
                    disabled: model.strokes === 0
                  }),
              DockButton(h, {
                icon: "check",
                label: text.strings.ui.done,
                message: SquiggleTogetherMessage.ClickedPictureDone(),
                tone: "done",
                grow: true,
                disabled: model.strokes === 0
              })
            ])
          ]
        : undefined
  return h.main.children(
    PadLayout(h, {
      header: [
        h.div.class("flex items-center gap-2 min-w-0").children(
          h.div.class("flex-1 min-w-0").children(
            GameHeader(h, {
              text,
              title: text.strings.apps[Game].name
            })
          ),
          voice && SpeakButton(h, strings.speak)
        )
      ],
      stage: [
        SquiggleStage(h, {
          settings,
          label: strings.board,
          onChange: ({ undoable, strokes }) => SquiggleTogetherMessage.ChangedPad({ undoable, strokes }),
          overlay: StageOverlay(h, model, band, text, voice)
        })
      ],
      side: [
        ...side,
        model.phase !== "finished" && h.div.class("tall:hidden").children(TipLine(h, tipFor(text, band))),
        model.notice !== null &&
          model.phase !== "finished" &&
          h.p.class("m-0 text-muted").attr("role", "status").children(model.notice)
      ],
      dock
    }),
    PadDrawerSheet(
      h,
      {
        open: model.drawer !== null && drawing,
        title: model.drawer === "tools" ? text.strings.ui.changeTool : text.strings.ui.crayons,
        onClose: SquiggleTogetherMessage.ClosedDrawer(),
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
                        onPick: (px) => SquiggleTogetherMessage.PickedBrushSize({ px })
                      },
                      text
                    )
                  ]
                })
              ]
            : [
                DrawerSwatches(
                  h,
                  { ink: model.ink, onPick: (ink) => SquiggleTogetherMessage.PickedCrayon({ ink }) },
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
        body: strings.startOverBody,
        onOpen: SquiggleTogetherMessage.ClickedStartOver(),
        onClose: SquiggleTogetherMessage.RequestedCloseStartOver(),
        onConfirm: SquiggleTogetherMessage.ClickedConfirmStartOver()
      },
      text
    )
  )
}
