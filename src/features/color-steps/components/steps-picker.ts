import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { Icon } from "../../../components/icon.ts"
import { pickFrame } from "../../../components/game-kit/rail-layout.ts"
import { StepsLevels } from "../../../constants/color-steps.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { ColorStepsMessage, Game, puzzleOf } from "../color-steps-message.ts"
import type { Puzzle } from "../color-steps-message.ts"

const LevelPreview = (h: Html.H<ColorStepsMessage>, puzzle: Puzzle) =>
  h.div
    .class("grid gap-[3px] w-full")
    .style({ gridTemplateColumns: `repeat(${puzzle.level.columns}, minmax(0, 1fr))` })
    .attr("aria-hidden", "true")
    .children(
      puzzle.colors.map((color, index) =>
        h.span
          .key(`preview-${index}`)
          .class("relative block aspect-square rounded-[22%] border-2 border-ink")
          .style({ background: color })
          .children(
            puzzle.locked.includes(index) &&
              h.span.class("absolute left-1/2 top-1/2 -translate-1/2 size-1.5 rounded-full bg-ink")
          )
      )
    )

export const Picker = (
  h: Html.H<ColorStepsMessage>,
  done: ReadonlyArray<string>,
  suggested: number,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games[Game]
  return h.main.class(pickFrame).children(
    GameHeader(h, {
      text,
      title: text.strings.apps[Game].name,
      speak: { text: text.strings.games[Game].intro, preferences }
    }),
    h.p
      .class(
        "m-0 inline-flex items-center gap-2 px-3.5 py-2 border-2 border-ink rounded-full bg-butter text-[0.98rem] narrow:text-[0.92rem]"
      )
      .children(Icon(h, "steps", "size-5 flex-none"), strings.intro),
    h.h2.class("m-0 font-display text-[1.3rem] leading-tight").children(strings.choose),
    h.ul
      .class(
        "m-0 p-0 list-none grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-5 narrow:grid-cols-2 narrow:gap-3"
      )
      .attr("aria-label", strings.choose)
      .children(
        StepsLevels.map((level, index) => {
          const puzzle = puzzleOf(index)
          const finished = done.includes(level.id)
          const name = strings.names[level.id]
          return h.li.key(level.id).children(
            h.button
              .class(
                ui.card,
                "w-full h-full",
                finished ? "bg-leaf" : "bg-card",
                index === suggested && "outline-4 outline-offset-4 outline-sun"
              )
              .attrs({ type: "button", "aria-label": name })
              .on("click", ColorStepsMessage.PickedLevel({ index }))
              .children(
                h.div
                  .class(
                    "relative grid place-items-center aspect-square p-[10%] rounded-xl bg-snow border-3 border-ink"
                  )
                  .children(puzzle !== null && LevelPreview(h, puzzle)),
                h.span
                  .class("flex items-center gap-2 min-w-0 px-0.5")
                  .children(
                    h.span
                      .class(
                        "grid place-items-center flex-none size-8 border-3 border-ink rounded-full font-display text-[1.05rem] leading-none",
                        finished ? "bg-sun" : "bg-card"
                      )
                      .children(finished ? Icon(h, "check", "size-4") : String(index + 1)),
                    h.span.class(ui.cardName, "truncate px-0").children(name)
                  )
              )
          )
        })
      )
  )
}
