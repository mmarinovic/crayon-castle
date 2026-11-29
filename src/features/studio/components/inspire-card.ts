import type { Html } from "@effect/ui/html"
import { Button } from "@effect/ui-kit"
import type { Text } from "../../../i18n/text.ts"
import { StudioMessage } from "../studio-message.ts"

const card =
  "absolute z-3 aspect-square p-0 overflow-hidden border-3 border-ink bg-white shadow-hard transition-[width,right,bottom] duration-200 ease-out motion-reduce:transition-none"
const smallCard = "right-0 bottom-0 w-[min(26cqmin,230px)] rounded-[18px] compact:w-[76px] compact:rounded-full"
const bigCard =
  "right-[calc(50%-min(40cqmin,380px))] bottom-[calc(50%-min(40cqmin,380px))] w-[min(80cqmin,760px)] rounded-[18px] compact:right-[calc(50%-45cqmin)] compact:bottom-[calc(50%-45cqmin)] compact:w-[90cqmin]"

export const InspireCard = (h: Html.H<StudioMessage>, example: string, big: boolean, text: Text) =>
  Button(h, { onPress: StudioMessage.ToggledInspireSize() })
    .class(card, big ? bigCard : smallCard)
    .attr("aria-label", big ? text.strings.ui.inspireShrink : text.strings.ui.inspireGrow)
    .attr("aria-expanded", String(big))
    .children(
      h.img.class("block size-full").attrs({ src: example, alt: text.strings.ui.inspireExample, decoding: "async" })
    )
