import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { White } from "../../../constants/basic-colors.ts"
import { LampLights, LightSwatch } from "../../../constants/shadow-puppets.ts"
import type { ColorLamp } from "../../../engine/shadow-puppets.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, ShadowPuppetsMessage } from "../shadow-puppets-message.ts"
import { lightName } from "./shadow-words.ts"

export const LampChips = (h: Html.H<ShadowPuppetsMessage>, lamps: ReadonlyArray<ColorLamp>, text: Text) =>
  h.div
    .class(
      "absolute left-1/2 -translate-x-1/2 top-[7%] z-10 flex items-center gap-1.5 p-1.5 border-3 border-ink rounded-full bg-card shadow-hard-3"
    )
    .attrs({ role: "group", "aria-label": text.strings.games[Game].lamps })
    .children(
      LampLights.map((light) => {
        const on = lamps.some((lamp) => lamp.light === light)
        return h.button
          .key(`chip-${light}`)
          .class(
            ui.press,
            "grid place-items-center size-12 border-3 border-ink rounded-full",
            on ? "shadow-hard-2 scale-105" : "opacity-55"
          )
          .style({ background: LightSwatch[light] ?? White })
          .attrs({
            type: "button",
            "aria-pressed": String(on),
            "aria-label": fill(text.strings.games[Game].addLamp, { color: lightName(text, light) })
          })
          .on("click", ShadowPuppetsMessage.ToggledLamp({ light }))
          .children(Icon(h, on ? "check" : "plus", "size-6"))
      })
    )
