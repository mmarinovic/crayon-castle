import { Icon } from "../../../components/icon.ts"
import { ui } from "../../../styles/ui.ts"
import { SquiggleTogetherMessage } from "../squiggle-together-message.ts"
import type { H } from "../squiggle-together-message.ts"

export const SpeakButton = (h: H, label: string) =>
  h.button
    .class(ui.press, "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card shadow-hard-3")
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", SquiggleTogetherMessage.ClickedSpeak())
    .children(Icon(h, "soundOn", "size-6"))

export const SmallSpeaker = (h: H, label: string, message: SquiggleTogetherMessage) =>
  h.button
    .class(
      ui.press,
      "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card shadow-hard-2 pointer-events-auto"
    )
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", message)
    .children(Icon(h, "soundOn", "size-6"))

export const TipLine = (h: H, tip: string) =>
  h.p
    .class("m-0 flex items-start gap-2 px-3 py-2 border-2 border-ink rounded-2xl bg-butter text-[0.9rem] leading-snug")
    .children(Icon(h, "players", "flex-none size-5 mt-0.5"), h.span.children(tip))
