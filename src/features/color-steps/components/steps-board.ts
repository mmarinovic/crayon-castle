import type { Html } from "@effect/ui/html"
import { Mount } from "@effect/ui"
import { TrackTileDrag } from "../../../board/gestures/tile-drag.ts"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import type { StepsLevel } from "../../../constants/color-steps.ts"
import { isPlaced } from "../../../engine/color-steps.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ColorStepsMessage, Game } from "../color-steps-message.ts"
import type { ColorStepsModel, Puzzle } from "../color-steps-message.ts"

const Frames = {
  1: "w-[min(100cqw,calc(100cqh*3.2))]",
  3: "w-[min(100cqw,calc(100cqh*0.92))]",
  4: "w-[min(100cqw,calc(100cqh*0.95))]",
  5: "w-[min(100cqw,calc(100cqh*0.96))]",
  6: "w-[min(100cqw,calc(100cqh*0.8))]"
} as const

const frameFor = (level: StepsLevel): string =>
  level.rows === 1
    ? Frames[1]
    : level.rows === 3
      ? Frames[3]
      : level.rows === 4
        ? Frames[4]
        : level.rows === 5
          ? Frames[5]
          : Frames[6]

const Tile = (
  h: Html.H<ColorStepsMessage>,
  model: ColorStepsModel,
  puzzle: Puzzle,
  position: number,
  solved: boolean,
  text: Text
) => {
  const strings = text.strings.games[Game]
  const tile = model.order[position] ?? position
  const color = puzzle.colors[tile] ?? ""
  const locked = puzzle.locked.includes(position)
  const placed = isPlaced(model.order, puzzle.colors, position)
  const dragging = model.held === position && model.drag !== null
  const selected = model.selected === position || (model.held === position && model.drag === null)
  const target = model.over === position && model.held !== null && model.held !== position && !locked
  const hintFrom = model.hint?.from === position
  const hintTo = model.hint?.to === position
  const columns = puzzle.level.columns
  const ripple = solved
    ? ((position % columns) + Math.floor(position / columns)) * AppConfig.colorSteps.rippleStepMs
    : 0
  return h.div
    .key(`slot-${position}`)
    .class("relative aspect-square", dragging && "z-20")
    .children(
      h.div
        .key(`tile-${position}-${solved ? "solved" : "play"}-${model.nudged === position ? model.nudges : 0}`)
        .class(
          "absolute inset-0 overflow-hidden rounded-[18%] border-3 border-ink transition-[transform,box-shadow] duration-150 ease-out motion-reduce:transition-none",
          locked ? "cursor-default" : "cursor-grab active:cursor-grabbing",
          dragging ? "pointer-events-none scale-110 shadow-hard-6 rotate-3" : "shadow-hard-2",
          selected && !dragging && "-translate-y-1 scale-105 shadow-hard-5 outline-4 outline-offset-2 outline-sun",
          target && "scale-90 outline-4 outline-offset-2 outline-ink",
          hintFrom && !dragging && "outline-4 outline-offset-2 outline-sun motion-safe:animate-nudge",
          hintTo && "outline-4 outline-dashed outline-offset-2 outline-ink",
          solved && "motion-safe:animate-[swirl_0.6s_ease-out_both]",
          model.nudged === position && !solved && "motion-safe:animate-swirl"
        )
        .attrs({
          "data-position": String(position),
          role: "img",
          "aria-label": fill(locked ? strings.lockedTile : strings.tile, { number: position + 1 })
        })
        .style({
          background: color,
          transform:
            dragging && model.drag !== null
              ? `translate(${model.drag.x}px, ${model.drag.y}px) scale(1.1) rotate(3deg)`
              : "",
          animationDelay: `${ripple}ms`,
          viewTransitionName: dragging ? "none" : `steps-tile-${tile}`
        })
        .children(
          h.span.class("absolute inset-x-[12%] top-[8%] h-[16%] rounded-full bg-white/25 pointer-events-none"),
          locked &&
            h.span.class(
              "absolute left-1/2 top-1/2 -translate-1/2 size-[18%] min-w-2.5 min-h-2.5 rounded-full bg-ink border-2 border-white pointer-events-none"
            ),
          placed &&
            !locked &&
            model.moved.includes(position) &&
            h.span
              .key(`shine-${tile}`)
              .class(
                "absolute inset-y-0 -inset-x-1/2 bg-linear-[105deg] from-transparent from-35% via-white/75 via-50% to-transparent to-65% pointer-events-none motion-safe:animate-reveal-shine motion-reduce:hidden"
              ),
          placed &&
            !locked &&
            model.moved.includes(position) &&
            h.span
              .key(`sparkle-${tile}`)
              .class("absolute right-[8%] bottom-[8%] text-white pointer-events-none motion-safe:animate-reveal-star")
              .children(Icon(h, "sparkle", "size-5"))
        )
    )
}

export const Board = (
  h: Html.H<ColorStepsMessage>,
  model: ColorStepsModel,
  puzzle: Puzzle,
  solved: boolean,
  text: Text
) => {
  const level = puzzle.level
  return h.div.class("relative flex-1 min-h-0 w-full grid place-items-center @container-size").children(
    h.div
      .key(`board-${level.id}-${model.seed}`)
      .class(
        "grid gap-[clamp(4px,1.2cqmin,10px)] p-[clamp(8px,2cqmin,18px)] border-4 border-ink rounded-5xl bg-card shadow-hard-5 touch-none select-none compact:shadow-hard-3",
        frameFor(level)
      )
      .style({ gridTemplateColumns: `repeat(${level.columns}, minmax(0, 1fr))` })
      .attrs({ role: "group", "aria-label": text.strings.games[Game].board })
      .onMount(
        TrackTileDrag({ board: `${level.id}-${model.seed}` }).pipe(
          Mount.map((gesture) =>
            gesture._tag === "Pressed"
              ? ColorStepsMessage.PressedTile({ position: gesture.position })
              : gesture._tag === "Dragged"
                ? ColorStepsMessage.DraggedTile({ x: gesture.x, y: gesture.y, over: gesture.over })
                : ColorStepsMessage.ReleasedTile({ over: gesture.over, moved: gesture.moved })
          )
        )
      )
      .children(puzzle.colors.map((_, position) => Tile(h, model, puzzle, position, solved, text)))
  )
}

export const Goal = (h: Html.H<ColorStepsMessage>, puzzle: Puzzle, label: string) =>
  h.div
    .class("grid gap-px p-1 border-3 border-ink rounded-xl bg-card shadow-hard-2 w-[88px] compact:w-16")
    .style({ gridTemplateColumns: `repeat(${puzzle.level.columns}, minmax(0, 1fr))` })
    .attrs({ role: "img", "aria-label": label, title: label })
    .children(
      puzzle.colors.map((color, index) =>
        h.span.key(`goal-${index}`).class("block aspect-square rounded-[3px]").style({ background: color })
      )
    )
