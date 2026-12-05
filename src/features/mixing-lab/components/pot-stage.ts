import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import type { MixingLabMessage } from "../mixing-lab-message.ts"
import { White } from "../../../constants/basic-colors.ts"

export interface PotStageOptions {
  readonly target: string | null
  readonly color: string | null
  readonly count: number
  readonly feeling: "solved" | "close" | "far" | null
}

const blob = "grid place-items-center size-44 small:size-32 border-3 border-ink rounded-full shadow-hard-5"
const caption = "font-display text-[1.1rem] text-muted"

export const PotStage = (h: Html.H<MixingLabMessage>, options: PotStageOptions, text: Text) =>
  h.div.class("flex flex-wrap items-center justify-center gap-8 small:gap-4").children(
    options.target !== null &&
      h.figure
        .class("m-0 flex flex-col items-center gap-2")
        .children(
          h.div
            .class(blob, "rounded-[46%_54%_50%_50%/55%_45%_55%_45%]")
            .style({ background: options.target })
            .attrs({ role: "img", "aria-label": text.strings.ui.mixTarget }),
          h.figcaption.class(caption).children(text.strings.ui.mixTarget)
        ),
    options.target !== null &&
      h.span
        .class(
          "grid place-items-center size-14 border-3 border-ink rounded-full font-display text-[1.6rem]",
          options.feeling === "solved" ? "bg-mint" : options.feeling === "close" ? "bg-sun" : "bg-card"
        )
        .attr("aria-hidden", "true")
        .children(options.feeling === "solved" ? Icon(h, "check", "size-8") : options.feeling === "close" ? "≈" : "?"),
    h.figure.class("m-0 flex flex-col items-center gap-2").children(
      h.div
        .key(`pot-${options.count}`)
        .class(blob, "motion-safe:animate-swirl")
        .style({ background: options.color ?? White })
        .attrs({
          role: "img",
          "aria-label":
            options.count === 0 ? text.strings.ui.mixEmptyPot : plural(text, text.strings.ui.mixedColor, options.count)
        })
        .children(options.count === 0 && Icon(h, "pot", "size-16 text-muted")),
      h.figcaption.class(caption).children(text.strings.ui.mixYours)
    )
  )
