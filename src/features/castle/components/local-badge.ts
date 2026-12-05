import type { Html } from "@effect/ui/html"
import type { Text } from "../../../i18n/text.ts"
import { CastleMessage } from "../castle-message.ts"

export const LocalBadge = (h: Html.H<CastleMessage>, text: Text) =>
  h.button
    .class(
      "inline-flex items-center gap-2 min-h-11 px-4 small:px-3 small:gap-1.5 border-3 border-ink rounded-2xl bg-mint shadow-hard-3 font-display text-[1.05rem] whitespace-nowrap transition-transform duration-120 active:translate-[3px] active:shadow-press motion-reduce:transition-none"
    )
    .attrs({ type: "button", "aria-label": text.strings.ui.localTitle })
    .on("click", CastleMessage.OpenedLocal())
    .children(text.strings.ui.localBadge)
