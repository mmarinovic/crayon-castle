import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { answerOf, dropStart, droppedPaint, frameCells, frameSize } from "../../../engine/paint-drops.ts"
import type { DropPaint, DropRound } from "../../../engine/paint-drops.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { button, ui } from "../../../styles/ui.ts"
import { PaintDropsMessage } from "../paint-drops-message.ts"
import type { PaintDropsModel } from "../paint-drops-message.ts"
import { DropMark, MiniDots, Splat, TenFrame } from "./drop-art.ts"
import { colorName } from "./drop-words.ts"

const Frames = (
  h: Html.H<PaintDropsMessage>,
  model: PaintDropsModel,
  round: DropRound,
  level: number,
  text: Text,
  interactive: boolean
) => {
  const strings = text.strings.games["paint-drops"]
  const cells = frameCells(round, model.dropped, model.feedback === "none")
  const filled = cells.filter((cell) => cell !== null && !cell.soaked).length
  const chunks = Array.from({ length: Math.ceil(cells.length / 10) }, (_, index) =>
    cells.slice(index * 10, index * 10 + 10)
  )
  return h.div
    .class("flex flex-col items-center justify-center gap-3 w-full max-w-[min(760px,100%)] compact:gap-2")
    .style({ maxWidth: chunks.length > 1 ? "min(520px, 100%, 52cqh * 1.25)" : "min(760px, 100%, 95cqh * 1.9)" })
    .children(
      chunks.map((chunk, index) =>
        TenFrame(h, {
          key: `frame-${index}`,
          cells: chunk,
          label: plural(text, strings.frame, index === 0 ? Math.min(10, filled) : Math.max(0, filled - 10)),
          glowEmpty: interactive && level <= 2,
          onEmpty: interactive ? PaintDropsMessage.ClickedPipette() : null,
          onDrop: interactive ? PaintDropsMessage.ClickedTakeBack() : null,
          numbered: round.kind === "fill" && level <= 3,
          offset: index * 10
        })
      )
    )
}

const ChoiceButtons = (
  h: Html.H<PaintDropsMessage>,
  model: PaintDropsModel,
  round: DropRound & { readonly choices: ReadonlyArray<number> },
  text: Text,
  enabled: boolean
) =>
  h.div.class("flex flex-wrap justify-center gap-3 compact:gap-2").children(
    round.choices.map((value) =>
      h.button
        .key(`choice-${value}`)
        .class(
          button("plain", "gap-1.5"),
          "flex-col justify-center min-w-[96px] min-h-[96px] px-3 rounded-4xl compact:min-w-[84px] compact:min-h-[84px]",
          model.wrongPick === value && "bg-blush! motion-safe:animate-swirl",
          model.solved && answerOf(round) === value && "bg-mint!"
        )
        .attrs({
          type: "button",
          "aria-label": plural(text, text.strings.games["paint-drops"].choose, value)
        })
        .disabled(!enabled)
        .on("click", PaintDropsMessage.ClickedChoice({ value }))
        .children(
          h.span.class("font-display text-[2.4rem] leading-none compact:text-[2rem]").children(String(value)),
          MiniDots(h, value)
        )
    )
  )

const FillControls = (h: Html.H<PaintDropsMessage>, model: PaintDropsModel, round: DropRound, text: Text) => {
  const strings = text.strings.games["paint-drops"]
  const paint = droppedPaint(round)
  const have = dropStart(round) + model.dropped
  const full = have >= frameSize(round)
  return h.div.class("flex items-center justify-center gap-4 flex-wrap compact:gap-2.5").children(
    h.button
      .class(
        ui.press,
        "grid place-items-center size-[clamp(84px,14vmin,112px)] border-4 border-ink rounded-full shadow-hard-5 bg-card disabled:opacity-40",
        !model.solved && model.dropped === 0 && "outline-4 outline-offset-2 outline-sun motion-safe:animate-nudge"
      )
      .attrs({ type: "button", "aria-label": fill(strings.pipette, { color: colorName(text, paint) }) })
      .disabled(model.solved || full)
      .on("click", PaintDropsMessage.ClickedPipette())
      .children(DropMark(h, paint, "size-[62%]")),
    h.div
      .class(
        "grid place-items-center min-w-[84px] h-[84px] px-3 border-3 border-ink rounded-4xl bg-card shadow-hard-3 compact:min-w-[72px] compact:h-[72px]"
      )
      .attr("aria-live", "polite")
      .children(
        h.span
          .key(`count-${have}`)
          .class("font-display text-[2.8rem] leading-none motion-safe:animate-swirl compact:text-[2.3rem]")
          .children(String(have))
      ),
    h.button
      .class(
        button("done", "gap-2"),
        "min-h-[84px] px-5 rounded-4xl font-display text-[1.35rem] compact:min-h-[72px] compact:px-4 compact:text-[1.15rem]"
      )
      .attrs({ type: "button" })
      .disabled(model.solved || model.dropped === 0)
      .on("click", PaintDropsMessage.ClickedCheck())
      .children(Icon(h, "check", "size-7"), strings.check)
  )
}

const SplatCard = (
  h: Html.H<PaintDropsMessage>,
  options: { paint: DropPaint; dots: ReadonlyArray<{ x: number; y: number }>; covered: boolean; seed: number }
) =>
  h.div
    .class("relative size-full max-w-full max-h-full aspect-square")
    .children(Splat(h, { paint: options.paint, dots: options.dots, covered: options.covered, seed: options.seed }))

export const RoundBoard = (
  h: Html.H<PaintDropsMessage>,
  model: PaintDropsModel,
  round: DropRound,
  level: number,
  text: Text
) => {
  const strings = text.strings.games["paint-drops"]
  const open = !model.solved
  switch (round.kind) {
    case "fill":
    case "partner":
      return h.div
        .class("flex flex-col items-center justify-center gap-4 size-full min-h-0 compact:gap-3")
        .children(
          h.div
            .class("flex-1 min-h-0 w-full grid place-items-center @container-size")
            .children(Frames(h, model, round, level, text, open)),
          FillControls(h, model, round, text)
        )
    case "add":
    case "takeAway":
      return h.div
        .class("flex flex-col items-center justify-center gap-4 size-full min-h-0 compact:gap-3")
        .children(
          h.div
            .class("flex-1 min-h-0 w-full grid place-items-center @container-size")
            .children(Frames(h, model, round, level, text, false)),
          ChoiceButtons(h, model, round, text, open)
        )
    case "snapshot": {
      const waiting = !model.covered && !model.solved && model.mistakes === 0 && round.flashMs > 0
      return h.div.class("flex flex-col items-center justify-center gap-4 size-full min-h-0 compact:gap-3").children(
        h.div.class("relative flex-1 min-h-0 w-full grid place-items-center @container-size").children(
          h.div
            .class("aspect-square")
            .style({ width: "min(100cqw, 100cqh, 440px)" })
            .attrs({
              role: "img",
              "aria-label": model.covered ? strings.covered : plural(text, strings.splat, round.count)
            })
            .children(SplatCard(h, { paint: round.paint, dots: round.dots, covered: model.covered, seed: model.seed }))
        ),
        ChoiceButtons(h, model, round, text, open && !waiting)
      )
    }
    case "compare": {
      const side = (index: 0 | 1) => {
        const count = index === 0 ? round.left : round.right
        const correct = answerOf(round) === index
        return h.button
          .key(`splat-${index}`)
          .class(
            ui.press,
            "relative grid place-items-center aspect-square p-2 border-4 border-ink rounded-5xl shadow-hard-5 compact:p-1 compact:rounded-4xl compact:shadow-hard-3",
            model.solved && correct
              ? "bg-mint"
              : model.wrongPick === index
                ? "bg-blush motion-safe:animate-swirl"
                : "bg-card"
          )
          .style({ width: "min(46cqw, 100cqh, 360px)" })
          .attrs({ type: "button", "aria-label": plural(text, strings.splat, count) })
          .disabled(!open)
          .on("click", PaintDropsMessage.ClickedChoice({ value: index }))
          .children(
            SplatCard(h, {
              paint: round.paints[index],
              dots: index === 0 ? round.leftDots : round.rightDots,
              covered: false,
              seed: model.seed + index
            }),
            (model.solved || model.wrongPick !== null) &&
              h.span
                .class(
                  "absolute -bottom-3 left-1/2 -translate-x-1/2 grid place-items-center min-w-12 h-12 px-2 border-3 border-ink rounded-full bg-sun font-display text-[1.6rem] leading-none"
                )
                .children(String(count))
          )
      }
      return h.div
        .class("flex items-center justify-center gap-[4cqw] size-full min-h-0 @container-size")
        .children(side(0), side(1))
    }
  }
}
