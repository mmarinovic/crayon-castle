import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { White } from "../../../constants/basic-colors.ts"
import { Pigments } from "../../../constants/palette.ts"
import type { Drops } from "../../../engine/mix.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import type { MixingLabMessage } from "../mixing-lab-message.ts"

export interface PotStageOptions {
  readonly target: string | null
  readonly color: string | null
  readonly drops: Drops
  readonly count: number
  readonly feeling: "solved" | "close" | "far" | null
}

const blob = "grid place-items-center aspect-square border-3 border-ink rounded-full shadow-hard-5"
const paired = "w-[clamp(96px,min(36cqw,52cqh),300px)]"
const alone = "w-[clamp(120px,min(64cqw,56cqh),340px)]"
const caption = "font-display text-[clamp(0.95rem,2.6cqw,1.2rem)] text-muted text-center"

const DropDots = (h: Html.H<MixingLabMessage>, drops: Drops) =>
  h.span
    .class("flex flex-wrap justify-center content-start gap-1 w-[clamp(96px,min(36cqw,52cqh),300px)] min-h-4")
    .attr("aria-hidden", "true")
    .children(
      Pigments.flatMap((pigment) =>
        Array.from({ length: drops[pigment.id] }, (_, index) =>
          h.span
            .key(`${pigment.id}-${index}`)
            .class("size-4 border-2 border-ink rounded-full")
            .style({ background: pigment.color })
        )
      )
    )

export const PotStage = (h: Html.H<MixingLabMessage>, options: PotStageOptions, text: Text) =>
  h.div
    .class("flex flex-wrap items-center justify-center content-center gap-[clamp(10px,3cqw,32px)] size-full p-[2cqh]")
    .children(
      options.target !== null &&
        h.figure
          .key("target")
          .class("m-0 flex flex-col items-center gap-2")
          .children(
            h.div
              .class(blob, paired, "rounded-[46%_54%_50%_50%/55%_45%_55%_45%]")
              .style({ background: options.target })
              .attrs({ role: "img", "aria-label": text.strings.ui.mixTarget }),
            h.figcaption.class(caption).children(text.strings.ui.mixTarget),
            h.span.class("min-h-4").attr("aria-hidden", "true")
          ),
      options.target !== null &&
        h.span
          .key("feeling")
          .class(
            "grid place-items-center size-[clamp(44px,9cqw,60px)] border-3 border-ink rounded-full font-display text-[1.6rem]",
            options.feeling === "solved"
              ? "bg-mint motion-safe:animate-bounce"
              : options.feeling === "close"
                ? "bg-sun"
                : "bg-card"
          )
          .attr("aria-hidden", "true")
          .children(
            options.feeling === "solved" ? Icon(h, "check", "size-8") : options.feeling === "close" ? "≈" : "?"
          ),
      h.figure
        .key("pot")
        .class("m-0 flex flex-col items-center gap-2")
        .children(
          h.div
            .key(`pot-${options.count}`)
            .class(blob, options.target === null ? alone : paired, "motion-safe:animate-swirl")
            .style({ background: options.color ?? White })
            .attrs({
              role: "img",
              "aria-label":
                options.count === 0
                  ? text.strings.ui.mixEmptyPot
                  : plural(text, text.strings.ui.mixedColor, options.count)
            })
            .children(options.count === 0 && Icon(h, "pot", "size-[40%] text-muted")),
          h.figcaption.class(caption).children(text.strings.ui.mixYours),
          DropDots(h, options.drops)
        )
    )
