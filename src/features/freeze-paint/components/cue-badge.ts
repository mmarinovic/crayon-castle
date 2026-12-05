import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { SpeakButton } from "../../../components/game-kit/rhythm-kit.ts"
import type { FreezeCue } from "../../../engine/freeze-paint.ts"
import type { Text } from "../../../i18n/text.ts"
import { Game } from "../freeze-paint-message.ts"
import type { Feedback } from "../freeze-paint-message.ts"

export const strings = (text: Text) => text.strings.games[Game]

export const cueLine = (text: Text, cue: FreezeCue): string => {
  const lines = strings(text)
  return cue === "freeze"
    ? lines.cueFreeze
    : cue === "slow"
      ? lines.cueSlow
      : cue === "blue"
        ? lines.cueBlue
        : lines.cuePaint
}

export const feedbackLine = (text: Text, feedback: Feedback): string => {
  const lines = strings(text)
  return feedback === "frozen"
    ? lines.frozen
    : feedback === "slipped"
      ? lines.slipped
      : feedback === "rushed"
        ? lines.rushed
        : lines.strayed
}

const CueLooks: Readonly<Record<FreezeCue, { readonly icon: IconName; readonly tone: string }>> = {
  paint: { icon: "music", tone: "bg-mint" },
  slow: { icon: "turtle", tone: "bg-sun" },
  blue: { icon: "drop", tone: "bg-baby" },
  freeze: { icon: "snowflake", tone: "bg-snow" }
}

export const CueBadge = <M>(
  h: Html.H<M>,
  options: {
    readonly cue: FreezeCue
    readonly step: number
    readonly label: string
    readonly speak: { readonly label: string; readonly message: M } | undefined
  }
) =>
  h.p
    .key(`cue-${options.step}`)
    .class(
      "absolute top-[4%] left-1/2 -translate-x-1/2 z-[5] flex items-center gap-2.5 w-max max-w-[92%] m-0 pl-2 pr-5 py-2 border-4 border-ink rounded-full font-display text-[1.6rem] leading-tight shadow-hard-5 motion-safe:animate-swirl compact:text-[1.2rem] compact:pr-4 compact:py-1.5",
      CueLooks[options.cue].tone
    )
    .attrs({ role: "status", "aria-live": "assertive" })
    .children(
      h.span
        .class("grid place-items-center flex-none size-12 rounded-full border-3 border-ink bg-card compact:size-10")
        .children(Icon(h, CueLooks[options.cue].icon, "size-7 compact:size-6")),
      h.span.class("min-w-0 text-balance").children(options.label),
      options.speak !== undefined && h.span.class("pointer-events-auto -mr-3").children(SpeakButton(h, options.speak))
    )
