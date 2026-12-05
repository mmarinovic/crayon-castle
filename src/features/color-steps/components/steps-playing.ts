import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { Icon } from "../../../components/icon.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../../components/game-kit/rail-layout.ts"
import { SoundRailButton } from "../../../components/game-kit/sound-toggle.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { isPlaced, isSolved } from "../../../engine/color-steps.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { ColorStepsMessage, Game } from "../color-steps-message.ts"
import type { ColorStepsModel, Puzzle } from "../color-steps-message.ts"
import { Board, Goal } from "./steps-board.ts"

const ProgressBar = (h: Html.H<ColorStepsMessage>, model: ColorStepsModel, puzzle: Puzzle, text: Text) => {
  const movable = puzzle.colors.map((_, index) => index).filter((index) => !puzzle.locked.includes(index))
  const done = movable.filter((position) => isPlaced(model.order, puzzle.colors, position)).length
  return h.div.class("flex-1 min-w-0 flex flex-col gap-1.5").children(
    h.div
      .class("relative h-5 border-3 border-ink rounded-full bg-snow overflow-hidden")
      .attrs({
        role: "progressbar",
        "aria-label": fill(text.strings.games[Game].progress, { done, total: movable.length }),
        "aria-valuemin": "0",
        "aria-valuemax": String(movable.length),
        "aria-valuenow": String(done)
      })
      .children(
        h.span
          .class("absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 motion-reduce:transition-none")
          .style({
            width: `${movable.length === 0 ? 100 : (done / movable.length) * 100}%`,
            background: `linear-gradient(90deg, ${puzzle.level.colors.join(", ")})`
          })
      )
  )
}

const TopBar = (h: Html.H<ColorStepsMessage>, model: ColorStepsModel, puzzle: Puzzle, text: Text) =>
  h.div
    .class(`flex items-center gap-3 px-3 py-2 ${ui.tray} compact:px-2 compact:py-1.5 compact:gap-2`)
    .children(
      Goal(h, puzzle, text.strings.games[Game].goal),
      h.div
        .class("flex-1 min-w-0 flex flex-col gap-1")
        .children(
          h.p
            .class("m-0 font-display text-[1.4rem] leading-tight truncate compact:text-[1.15rem]")
            .children(text.strings.games[Game].names[puzzle.level.id]),
          ProgressBar(h, model, puzzle, text)
        )
    )

export const Playing = (
  h: Html.H<ColorStepsMessage>,
  model: ColorStepsModel,
  puzzle: Puzzle,
  sound: boolean,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games[Game]
  const solved = isSolved(model.order, puzzle.colors)
  return RailLayout(h).children(
    h.div.class("[grid-area:head] min-w-0").children(
      GameHeader(h, {
        text,
        title: text.strings.apps[Game].name,
        speak: { text: text.strings.games[Game].intro, preferences }
      })
    ),
    h.div.class(stageArea, "flex flex-col gap-3 compact:gap-2").children(
      solved
        ? h.div
            .key("won")
            .class(
              `flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-3 py-2.5 ${ui.panel} motion-safe:animate-swirl compact:px-2 compact:py-2`
            )
            .attr("role", "status")
            .children(
              h.p
                .class("m-0 flex items-center gap-2 font-display text-[1.6rem] leading-tight compact:text-[1.3rem]")
                .children(Icon(h, "sparkle", "size-8 text-sun"), strings.won),
              h.div.class("flex flex-wrap justify-center gap-2.5 compact:gap-2").children(
                BigButton(h, {
                  icon: "sparkle",
                  label: strings.next,
                  message: ColorStepsMessage.ClickedNext(),
                  tone: "primary"
                }),
                BigButton(h, {
                  icon: "shuffle",
                  label: strings.again,
                  message: ColorStepsMessage.ClickedShuffle(),
                  tone: "done"
                })
              )
            )
        : TopBar(h, model, puzzle, text),
      Board(h, model, puzzle, solved, text)
    ),
    PlayRail(h).children(
      RailButton(h, {
        icon: "bulb",
        label: strings.hint,
        message: ColorStepsMessage.ClickedHint(),
        disabled: solved,
        pressed: model.hint !== null
      }),
      RailButton(h, { icon: "shuffle", label: strings.shuffle, message: ColorStepsMessage.ClickedShuffle() }),
      RailDivider(h),
      RailButton(h, { icon: "grid", label: strings.all, message: ColorStepsMessage.ClickedAllLevels() }),
      SoundRailButton(h, { sound, text, toggled: ColorStepsMessage.ToggledSound })
    )
  )
}
