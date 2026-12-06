import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { White } from "../../../constants/basic-colors.ts"
import { LightSwatch } from "../../../constants/shadow-puppets.ts"
import type { Challenge } from "../../../engine/shadow-puppets.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, ShadowPuppetsMessage } from "../shadow-puppets-message.ts"
import { lightName } from "./shadow-words.ts"

export const ChoiceButtons = (
  h: Html.H<ShadowPuppetsMessage>,
  chosen: string | null,
  challenge: Challenge,
  text: Text
) => {
  const strings = text.strings.games[Game]
  const face = (answer: string) => {
    switch (answer) {
      case "left":
        return Icon(h, "back", "size-9")
      case "right":
        return Icon(h, "back", "size-9 rotate-180")
      case "bigger":
        return h.span.class("block size-10 rounded-full bg-ink").attr("aria-hidden", "true")
      case "smaller":
        return h.span.class("block size-4 my-3 rounded-full bg-ink").attr("aria-hidden", "true")
      default:
        return h.span
          .class("block size-11 border-3 border-ink rounded-full compact:size-9")
          .style({ background: LightSwatch[Number(answer)] ?? White })
          .attr("aria-hidden", "true")
    }
  }
  const pill = (answer: string, label: string) =>
    h.button
      .key(`answer-${answer}`)
      .class(
        ui.press,
        "flex flex-col items-center justify-center gap-1 min-w-[92px] min-h-[92px] px-3 py-2 border-3 border-ink rounded-4xl shadow-hard-3 font-display text-[1.1rem] leading-none compact:min-w-[78px] compact:min-h-[78px] compact:text-[0.95rem]",
        chosen === null
          ? "bg-card"
          : answer === challenge.answer
            ? "bg-mint"
            : chosen === answer
              ? "bg-blush motion-safe:animate-swirl"
              : "bg-card opacity-60",
        chosen === null && "motion-safe:animate-nudge"
      )
      .attrs({
        type: "button",
        "data-answer": answer,
        "aria-pressed": String(chosen === answer),
        "aria-label": label
      })
      .disabled(chosen !== null)
      .on("click", ShadowPuppetsMessage.ClickedAnswer({ answer }))
      .children(face(answer), h.span.children(label))
  if (challenge.kind === "side") {
    return [
      h.div.key("side-left").class("absolute left-[12%] top-[8%] z-10").children(pill("left", strings.left)),
      h.div.key("side-right").class("absolute right-[12%] top-[8%] z-10").children(pill("right", strings.right))
    ]
  }
  if (challenge.kind === "size") {
    return [
      h.div
        .key("size-row")
        .class("absolute inset-x-0 top-[22%] z-10 flex justify-center gap-[18%]")
        .children(pill("bigger", strings.bigger), pill("smaller", strings.smaller))
    ]
  }
  if (challenge.kind === "color") {
    return [
      h.div
        .key("color-row")
        .class("absolute inset-x-0 top-[12%] z-10 flex justify-center gap-3 compact:gap-2")
        .children(challenge.choices.map((answer) => pill(answer, lightName(text, Number(answer)))))
    ]
  }
  return []
}
