import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { DotColors, DotPuzzles } from "../../../constants/dot-to-dot.ts"
import type { DotPuzzle, DotPuzzleId } from "../../../constants/dot-to-dot.ts"
import { puzzleDots } from "../../../engine/dot-to-dot.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { DotToDotMessage } from "../dot-to-dot-message.ts"

const Preview = (h: Html.H<DotToDotMessage>, puzzle: DotPuzzle, easy: boolean, solved: boolean) => {
  const dots = puzzleDots(puzzle.dots, easy && !solved, AppConfig.dotToDot.easyDots)
  const points = dots.map((dot) => `${8 + dot.x * 84},${8 + dot.y * 84}`).join(" ")
  return h.svg
    .class("size-full")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.polygon.attrs({
        points,
        fill: solved ? puzzle.color : "none",
        stroke: solved ? DotColors.line : DotColors.shadow,
        "stroke-width": solved ? "2.4" : "1.6",
        "stroke-dasharray": solved ? "none" : "1 4",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }),
      ...dots.map((dot, index) =>
        h.circle.key(`dot-${index}`).attrs({
          cx: String(8 + dot.x * 84),
          cy: String(8 + dot.y * 84),
          r: index === 0 ? "3.6" : "2.4",
          fill: index === 0 ? DotColors.next : DotColors.dot,
          stroke: DotColors.line,
          "stroke-width": index === 0 ? "1.2" : "0"
        })
      )
    )
}

export const PuzzlePicker = (
  h: Html.H<DotToDotMessage>,
  options: { readonly easy: boolean; readonly solved: ReadonlyArray<DotPuzzleId> },
  text: Text
) => {
  const strings = text.strings.games["dot-to-dot"]
  return h.ul
    .class(
      "m-0 p-0 list-none grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-5 narrow:grid-cols-2 narrow:gap-3"
    )
    .attr("aria-label", strings.choose)
    .children(
      DotPuzzles.map((puzzle) => {
        const solved = options.solved.includes(puzzle.id)
        const name = strings.puzzles[puzzle.id]
        return h.li.key(puzzle.id).children(
          h.button
            .class(ui.card, "w-full items-center", solved ? "bg-leaf" : "bg-card")
            .attrs({ type: "button", "aria-label": name })
            .on("click", DotToDotMessage.PickedPuzzle({ id: puzzle.id }))
            .children(
              h.div.class(ui.thumb, "w-full p-1").children(Preview(h, puzzle, options.easy, solved)),
              h.span
                .class(ui.cardName, "flex items-center justify-center gap-1.5 min-h-7 capitalize")
                .children(solved && Icon(h, "check", "size-5 text-mint"), solved ? name : "?")
            )
        )
      })
    )
}
