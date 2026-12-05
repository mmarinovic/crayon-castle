import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { TintDecor } from "../../../constants/tint-scale.ts"
import { isFull, jarColor, nextTintStep, tintStatus, unitsOf, vesselOf } from "../../../engine/tint-scale.ts"
import type { TintPuzzle, TintStatus } from "../../../engine/tint-scale.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { TintScaleMessage } from "../tint-scale-message.ts"
import type { TintScaleModel } from "../tint-scale-message.ts"
import { Beads, Bridge, Dropper, Jar, MatchBadge } from "./lab-bench.ts"

const Game = "tint-scale" as const
const config = AppConfig.tintScale

const statusLine = (text: Text, status: TintStatus, full: boolean): string => {
  const strings = text.strings.games[Game]
  return status === "solved"
    ? strings.solved
    : status === "same"
      ? strings.same
      : status === "spoiled"
        ? strings.spoiled
        : full
          ? strings.full
          : ""
}

const Bench = (
  h: Html.H<TintScaleMessage>,
  model: TintScaleModel,
  puzzle: TintPuzzle,
  status: TintStatus,
  text: Text
) => {
  const strings = text.strings.games[Game]
  const target = jarColor(puzzle.target) ?? TintDecor.water
  const mine = vesselOf(puzzle, model.added)
  const tallest = Math.max(unitsOf(puzzle.target), puzzle.capacity)
  const unit = `min(${(config.jarShare / tallest).toFixed(2)}cqh, ${config.unitCap}cqh)`
  return h.div.class("relative flex-1 min-h-0 w-full flex items-end justify-center @container-size").children(
    h.div
      .class(
        "relative grid grid-cols-[auto_auto_auto] items-end justify-center gap-x-[5cqw] [--jar-w:min(28cqw,32cqh)]"
      )
      .children(
        model.solved && Bridge(h, target),
        Jar(h, {
          id: "target",
          recipe: puzzle.target,
          capacity: unitsOf(puzzle.target),
          color: target,
          label: strings.target,
          drop: null,
          wobble: 0,
          glow: model.solved,
          unit
        }),
        h.div.class("self-center").children(MatchBadge(h, status)),
        Jar(h, {
          id: "mine",
          recipe: mine,
          capacity: puzzle.capacity,
          color: jarColor(mine),
          label: plural(text, strings.jar, unitsOf(mine), { total: puzzle.capacity }),
          drop: model.lastDrop === null ? null : { key: model.plops, ingredient: model.lastDrop },
          wobble: model.wobble,
          glow: model.solved,
          unit
        }),
        h.div
          .class("col-span-3 relative z-[1] -mt-1 -mx-[7cqw] h-5 border-4 border-ink rounded-lg shadow-hard-3")
          .style({ background: `linear-gradient(${TintDecor.wood}, ${TintDecor.woodDark})` })
          .attr("aria-hidden", "true"),
        Beads(h, puzzle.target, unitsOf(puzzle.target), puzzle.showRecipe ? null : strings.secret),
        h.span,
        Beads(h, mine, puzzle.capacity, null)
      )
  )
}

const Droppers = (
  h: Html.H<TintScaleMessage>,
  model: TintScaleModel,
  puzzle: TintPuzzle,
  level: number,
  text: Text
) => {
  const strings = text.strings.games[Game]
  const locked = model.solved || model.finished || isFull(puzzle, model.added)
  const demo =
    level <= config.demoUntilLevel && unitsOf(model.added) === 0 && model.hint === null
      ? nextTintStep(puzzle, model.added)
      : null
  return h.div.class("flex flex-wrap items-end justify-center gap-4 pt-2 compact:gap-2").children(
    puzzle.droppers.map((ingredient) =>
      Dropper(h, {
        ingredient,
        label: fill(strings.addDrop, { paint: strings.paints[ingredient] }),
        message: TintScaleMessage.AddedDrop({ ingredient }),
        disabled: locked,
        glow: !locked && (model.hint === ingredient || demo === ingredient)
      })
    )
  )
}

export const Lab = (
  h: Html.H<TintScaleMessage>,
  model: TintScaleModel,
  puzzle: TintPuzzle,
  level: number,
  text: Text
) => {
  const strings = text.strings.games[Game]
  const status = tintStatus(puzzle, model.added)
  const full = isFull(puzzle, model.added)
  return h.div
    .class(
      "relative flex-1 min-h-0 flex flex-col gap-2 px-3 pt-3 pb-3 overflow-hidden border-4 border-ink rounded-5xl shadow-hard-5 compact:px-2 compact:pt-2 compact:rounded-3xl compact:shadow-hard-3"
    )
    .style({ background: `radial-gradient(120% 80% at 50% 0%, ${TintDecor.wallGlow}, ${TintDecor.wall} 70%)` })
    .attrs({ "data-level": String(level), "data-next": nextTintStep(puzzle, model.added) })
    .children(
      h.div.class("flex items-center justify-between gap-2").children(
        LevelMeter(h, { look: "climb", level, climbed: model.climbed, label: fill(strings.level, { level }) }),
        RoundDots(h, {
          look: "swatches",
          shape: "jar",
          fills: model.matched,
          current: model.round,
          total: config.rounds,
          label: fill(strings.round, { done: model.matched.length, total: config.rounds })
        })
      ),
      Bench(h, model, puzzle, status, text),
      Droppers(h, model, puzzle, level, text),
      h.p
        .class("sr-only")
        .attrs({ role: "status", "aria-live": "polite" })
        .children(statusLine(text, status, full)),
      model.finished &&
        FinishCard(h, {
          look: "medal",
          title: strings.won,
          art: model.matched.map((color, index) =>
            h.span
              .key(`won-${index}`)
              .class(
                "relative size-14 border-4 border-ink rounded-[10px_10px_22px_22px] shadow-hard-3 motion-safe:animate-bounce narrow:size-11"
              )
              .style({ background: color, animationDelay: `${index * 140}ms` })
              .children(h.span.class("absolute left-[16%] top-[14%] bottom-[18%] w-[14%] rounded-full bg-white/50"))
          ),
          actions: [
            BigButton(h, {
              icon: "sparkle",
              label: strings.again,
              message: TintScaleMessage.ClickedAgain(),
              tone: "primary"
            }),
            BigButton(h, { icon: "grid", label: text.strings.ui.menu, message: TintScaleMessage.ClickedBack() })
          ]
        })
    )
}
