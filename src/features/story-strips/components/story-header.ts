import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { Icon } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game } from "../story-strips-message.ts"
import type { StoryStripsMessage } from "../story-strips-message.ts"

type H = Html.H<StoryStripsMessage>

export const SpeakerButton = (h: H, label: string, message: StoryStripsMessage, size: "small" | "big" = "small") =>
  h.button
    .class(
      ui.press,
      "grid place-items-center flex-none border-3 border-ink rounded-full bg-card pointer-events-auto",
      size === "big" ? "size-14 shadow-hard-3" : "size-12 shadow-hard-2"
    )
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", message)
    .children(Icon(h, "soundOn", size === "big" ? "size-7" : "size-6"))

export const Header = (h: H, text: Text, extra: View.Input<StoryStripsMessage>) =>
  h.div.class("flex items-center gap-2 min-w-0").children(
    h.div.class("flex-1 min-w-0").children(
      GameHeader(h, {
        text,
        title: text.strings.apps[Game].name
      })
    ),
    extra
  )
