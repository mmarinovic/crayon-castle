import type { Html } from "@effect/ui/html"
import { Button } from "@effect/ui-kit"
import { Icon } from "../../../components/icon.ts"
import { StudioMessage } from "../studio-message.ts"

export const FinishHint = (h: Html.H<StudioMessage>, hint: string, drawing: boolean) =>
  Button(h, { onPress: StudioMessage.PickedMode({ mode: "pen" }) })
    .class(
      "absolute top-1 left-1/2 -translate-x-1/2 z-3 flex items-center gap-2 max-w-[90%] px-4 py-2 border-3 border-ink rounded-full shadow-hard-3 font-display text-[1.05rem] leading-tight",
      drawing ? "bg-sun" : "bg-butter"
    )
    .attr("aria-pressed", String(drawing))
    .children(Icon(h, "pen"), hint)
