import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import type { DropRound } from "../../../engine/paint-drops.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { PaintDropsMessage } from "../paint-drops-message.ts"
import type { PaintDropsModel } from "../paint-drops-message.ts"
import { feedbackText, promptOf } from "./drop-words.ts"

const Config = AppConfig.paintDrops

export const SpeakButton = (h: Html.H<PaintDropsMessage>, label: string) =>
  h.button
    .class(
      ui.press,
      "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card shadow-hard-2 compact:size-11"
    )
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", PaintDropsMessage.ClickedSpeak())
    .children(Icon(h, "soundOn", "size-6"))

export const PromptBar = (
  h: Html.H<PaintDropsMessage>,
  model: PaintDropsModel,
  round: DropRound,
  text: Text,
  speaker: boolean
) => {
  const strings = text.strings.games["paint-drops"]
  const said = feedbackText(text, model, round)
  const tone = model.feedback === "good" ? "bg-mint" : model.feedback === "none" ? "bg-card" : "bg-butter"
  return h.div
    .class(
      "flex items-center gap-2.5 min-h-[64px] px-2.5 py-1.5 border-3 border-ink rounded-3xl shadow-hard transition-colors duration-200 motion-reduce:transition-none compact:min-h-14 compact:gap-2 compact:px-2",
      tone
    )
    .children(
      speaker && SpeakButton(h, strings.speakAgain),
      h.p
        .key(`said-${model.feedbackKey}`)
        .class(
          "flex-1 min-w-0 m-0 font-display text-[clamp(1.05rem,2.6vw,1.45rem)] leading-tight text-balance",
          model.feedback !== "none" && "motion-safe:animate-[pulse_0.5s_ease-out_1]"
        )
        .attr("aria-live", "polite")
        .children(said === "" ? promptOf(text, round, model.covered) : said),
      h.div
        .class("flex items-center gap-1 flex-none")
        .attrs({
          role: "img",
          "aria-label": fill(strings.round, {
            done: model.jars.length,
            total: Config.roundsPerSession
          })
        })
        .children(
          Array.from({ length: Config.roundsPerSession }, (_, index) => {
            const color = model.jars[index]
            return h.span
              .key(`jar-${index}`)
              .class(
                "block w-4 h-5 rounded-b-[7px] rounded-t-[3px] border-[2.5px] border-ink transition-transform duration-200 motion-reduce:transition-none compact:w-3 compact:h-4",
                color === undefined && index === model.roundIndex && "bg-sun scale-110",
                color === undefined && index !== model.roundIndex && "bg-snow"
              )
              .style(color === undefined ? {} : { background: color })
          })
        )
    )
}
