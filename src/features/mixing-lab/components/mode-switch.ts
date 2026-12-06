import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { MixingLabMessage } from "../mixing-lab-message.ts"
import type { LabMode } from "../mixing-lab-message.ts"

const choice =
  "flex-1 inline-flex items-center justify-center gap-1.5 min-w-0 min-h-11 px-2 rounded-full font-display text-[1rem] transition-transform duration-120 active:scale-95 motion-reduce:transition-none aria-pressed:bg-sun aria-pressed:shadow-hard-2"

const Choice = (h: Html.H<MixingLabMessage>, mode: LabMode, current: LabMode, icon: IconName, label: string) =>
  h.button
    .key(mode)
    .class(choice)
    .attrs({ type: "button", "aria-pressed": String(mode === current) })
    .on("click", MixingLabMessage.PickedMode({ mode }))
    .children(Icon(h, icon, "size-5 flex-none"), h.span.class("truncate").children(label))

export const ModeSwitch = (h: Html.H<MixingLabMessage>, mode: LabMode, text: Text) =>
  h.div
    .key("mode")
    .class("flex gap-1 p-1 border-3 border-ink rounded-full bg-card")
    .children(
      Choice(h, "challenge", mode, "sparkle", text.strings.ui.mixChallenge),
      Choice(h, "free", mode, "pot", text.strings.ui.mixFree)
    )
