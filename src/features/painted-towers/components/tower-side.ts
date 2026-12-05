import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { Bubble, PanelButton } from "../../../components/game-kit/brain-kit.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { BlockColors } from "../../../constants/painted-towers.ts"
import { neededTurn } from "../../../engine/painted-towers.ts"
import type { TowerPuzzle } from "../../../engine/painted-towers.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { PaintedTowersMessage, blockName, config, strings } from "../painted-towers-message.ts"
import type { PaintedTowersModel, Tool } from "../painted-towers-message.ts"

const ToolSwatch = (h: Html.H<PaintedTowersMessage>, tool: Tool, current: Tool, label: string) =>
  h.button
    .key(tool)
    .class(
      "grid place-items-center size-14 border-3 border-ink rounded-2xl shadow-hard-2 transition-transform duration-120 active:scale-90 aria-pressed:scale-110 aria-pressed:shadow-picked motion-reduce:transition-none tall:size-12 tall:rounded-2xl",
      tool === "eraser" ? "bg-snow" : ""
    )
    .style(
      tool === "eraser"
        ? {}
        : { background: `linear-gradient(rgba(255,255,255,0.25), rgba(42,35,80,0.06)), ${BlockColors[tool]}` }
    )
    .attrs({ type: "button", "aria-label": label, "aria-pressed": String(tool === current) })
    .on("click", PaintedTowersMessage.PickedTool({ tool }))
    .children(
      tool === "eraser" ? Icon(h, "eraser", "size-7") : tool === current ? Icon(h, "cube", "size-7 text-white") : null
    )

const SpinButtons = (h: Html.H<PaintedTowersMessage>, text: Text, glow: "left" | "right" | null, busy: boolean) => [
  PanelButton(h, {
    icon: "spinLeft",
    label: strings(text).spinLeft,
    message: PaintedTowersMessage.ClickedSpinLeft(),
    glow: glow === "left",
    disabled: busy,
    iconOnly: true
  }),
  PanelButton(h, {
    icon: "spinRight",
    label: strings(text).spinRight,
    message: PaintedTowersMessage.ClickedSpinRight(),
    glow: glow === "right",
    disabled: busy,
    iconOnly: true
  })
]

interface SideOptions {
  readonly model: PaintedTowersModel
  readonly puzzle: TowerPuzzle
  readonly text: Text
  readonly busy: boolean
  readonly turns: number
  readonly glowHint: boolean
  readonly solvedRounds: number
}

export const TowerSide = (
  h: Html.H<PaintedTowersMessage>,
  { model, puzzle, text, busy, turns, glowHint, solvedRounds }: SideOptions
) => {
  const s = strings(text)
  const bubble =
    model.result === "solved"
      ? Bubble(h, {
          key: "solved",
          tone: "bg-mint",
          icon: "sticker",
          children: [model.bumped ? s.levelUp : s.solved]
        })
      : model.result === "oops"
        ? Bubble(h, { key: `oops-${model.snaps}`, tone: "bg-blush", icon: "spinRight", children: [s.oops] })
        : Bubble(h, {
            key: `tip-${puzzle.kind}`,
            tone: "bg-butter",
            icon: puzzle.kind === "spin" ? "camera" : puzzle.kind === "net" ? "cube" : "tower",
            children: [puzzle.kind === "spin" ? s.tipSpin : puzzle.kind === "net" ? s.tipNet : s.tipBuild]
          })
  const dots = RoundDots(h, {
    look: "checks",
    done: solvedRounds,
    total: config.roundsPerSession,
    label: fill(s.rounds, { done: solvedRounds, total: config.roundsPerSession })
  })
  const hintButton = PanelButton(h, {
    icon: "bulb",
    label: s.hint,
    message: PaintedTowersMessage.ClickedHint(),
    glow: glowHint,
    disabled: busy,
    iconOnly: true
  })
  return puzzle.kind === "spin"
    ? [
        bubble,
        h.div
          .key("spin-row")
          .class("flex gap-2")
          .children(...SpinButtons(h, text, model.hint ? neededTurn(puzzle.answer, turns) : null, busy), hintButton),
        h.div
          .key("snap-row")
          .class("flex")
          .children(
            PanelButton(h, {
              icon: "camera",
              label: s.snap,
              message: PaintedTowersMessage.ClickedSnap(),
              tone: "done",
              big: true,
              disabled: busy
            })
          ),
        dots
      ]
    : puzzle.kind === "net"
      ? [
          bubble,
          h.div
            .key("net-row")
            .class("flex gap-2")
            .children(
              PanelButton(h, {
                icon: "bulb",
                label: s.hint,
                message: PaintedTowersMessage.ClickedHint(),
                glow: glowHint,
                disabled: busy
              })
            ),
          dots
        ]
      : [
          bubble,
          h.div
            .key("tools")
            .class("flex flex-wrap justify-center gap-2 tall:gap-1.5")
            .attrs({ role: "group", "aria-label": text.strings.ui.crayons })
            .children(
              ...puzzle.palette.map((block) => ToolSwatch(h, block, model.tool, blockName(text, block))),
              ToolSwatch(h, "eraser", model.tool, s.eraser)
            ),
          h.div
            .key("build-row")
            .class("flex gap-2")
            .children(
              PanelButton(h, {
                icon: "undo",
                label: s.undo,
                message: PaintedTowersMessage.ClickedUndo(),
                disabled: busy || model.history.length === 0,
                iconOnly: true
              }),
              ...SpinButtons(h, text, null, busy),
              hintButton
            ),
          dots
        ]
}
