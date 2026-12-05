import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { RainbowRoadMessage } from "../rainbow-road-message.ts"
import type { Mode } from "../rainbow-road-message.ts"

const ModeCard = (
  h: Html.H<RainbowRoadMessage>,
  options: { icon: IconName; title: string; hint: string; mode: Mode; tone: string }
) =>
  h.button
    .class(
      ui.press,
      options.tone,
      "flex flex-col flex-1 min-w-[min(260px,100%)] items-center justify-center gap-3 min-h-[190px] p-5 border-3 border-ink rounded-4xl shadow-hard-5 text-center narrow:min-h-[120px] narrow:flex-row narrow:justify-start narrow:text-left narrow:gap-4 narrow:p-4"
    )
    .attrs({ type: "button" })
    .on("click", RainbowRoadMessage.PickedMode({ mode: options.mode }))
    .children(
      h.span
        .class(
          "grid place-items-center flex-none size-20 border-3 border-ink rounded-full bg-card shadow-hard-3 narrow:size-16"
        )
        .children(Icon(h, options.icon, "size-11 narrow:size-9")),
      h.span
        .class("flex flex-col gap-1 min-w-0")
        .children(
          h.span.class("font-display text-[1.6rem] leading-tight narrow:text-[1.3rem]").children(options.title),
          h.span.class("text-[0.98rem] leading-snug text-ink/80 narrow:text-[0.9rem]").children(options.hint)
        )
    )

const TogetherTip = (h: Html.H<RainbowRoadMessage>, text: string) =>
  h.p
    .class(
      "m-0 self-center inline-flex items-center gap-2 max-w-full px-3.5 py-1.5 border-2 border-ink rounded-full bg-butter text-[0.95rem] leading-tight text-center compact:text-[0.85rem]"
    )
    .children(Icon(h, "players", "flex-none size-5"), text)

export const PickPanel = (h: Html.H<RainbowRoadMessage>, text: Text, speaker: boolean) => {
  const strings = text.strings.games["rainbow-road"]
  return h.div
    .class("flex flex-col items-center justify-center gap-5 h-full overflow-auto py-2 narrow:gap-3.5")
    .children(
      h.div
        .class("flex flex-col items-center gap-1.5 text-center")
        .children(
          h.div
            .class("flex items-center gap-2.5")
            .children(
              speaker && SpeakButton(h, strings.speakAgain),
              h.p.class("m-0 font-display text-[clamp(1.6rem,4vw,2.3rem)] leading-tight").children(strings.pickTitle)
            ),
          h.p.class("m-0 text-muted text-[1.05rem] narrow:text-[0.95rem]").children(strings.intro)
        ),
      h.div.class("flex flex-wrap justify-center gap-5 w-full max-w-[760px] narrow:flex-col narrow:gap-3").children(
        ModeCard(h, {
          icon: "players",
          title: strings.modeDuo,
          hint: strings.modeDuoHint,
          mode: "duo",
          tone: "bg-sun"
        }),
        ModeCard(h, {
          icon: "shield",
          title: strings.modeKnight,
          hint: strings.modeKnightHint,
          mode: "knight",
          tone: "bg-baby"
        })
      ),
      TogetherTip(h, strings.together)
    )
}

export const SpeakButton = (h: Html.H<RainbowRoadMessage>, label: string) =>
  h.button
    .class(
      ui.press,
      "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card shadow-hard-2 compact:size-11"
    )
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", RainbowRoadMessage.ClickedSpeak())
    .children(Icon(h, "soundOn", "size-6"))
