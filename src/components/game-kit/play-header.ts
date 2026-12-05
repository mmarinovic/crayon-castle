import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { button } from "../../styles/ui.ts"
import type { Text } from "../../i18n/text.ts"
import { HowToPlayButton } from "../how-to-play.ts"

export interface PlayHeaderOptions<M> {
  readonly text: Text
  readonly title: string
  readonly action: {
    readonly message: M
    readonly icon: IconName
    readonly label: string
  }
}

export const PlayHeader = <M>(h: Html.H<M>, options: PlayHeaderOptions<M>) =>
  h.header
    .class("flex-none flex items-center gap-2.5 min-w-0")
    .children(
      h.h1
        .class(
          "flex-1 min-w-0 m-0 font-display text-[clamp(1.35rem,4vw,2.1rem)] leading-tight overflow-hidden text-ellipsis whitespace-nowrap"
        )
        .children(options.title),
      HowToPlayButton(h, options.text.strings.ui.howToPlay),
      h.button
        .class(button("plain", "gap-2"), "min-h-12 compact:px-3")
        .attrs({ type: "button", "aria-label": options.action.label })
        .on("click", options.action.message)
        .children(Icon(h, options.action.icon), h.span.class("compact:hidden").children(options.action.label))
    )
