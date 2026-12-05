import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, config } from "../shadow-puppets-message.ts"
import type { ShadowPuppetsMessage, ShadowPuppetsModel } from "../shadow-puppets-message.ts"

export const ShadowStatus = (h: Html.H<ShadowPuppetsMessage>, model: ShadowPuppetsModel, level: number, text: Text) => {
  const strings = text.strings.games[Game]
  const done = Math.min(model.played, config.challengesPerSession)
  return h.div.class(ui.statusBar).children(
    model.phase === "show"
      ? h.span
          .class("inline-flex items-center gap-1.5 font-display text-[1.15rem] compact:text-base")
          .children(Icon(h, "lantern", "size-6"), strings.show)
      : h.div
          .class("flex items-center gap-2 flex-none")
          .children(
            Icon(h, "lantern", "flex-none size-6 compact:size-5"),
            LevelMeter(h, { look: "pips", level, max: config.levels.length, label: fill(strings.level, { level }) })
          ),
    model.phase !== "show" &&
      RoundDots(h, {
        look: "icons",
        icon: "bulb",
        done,
        total: config.challengesPerSession,
        label: plural(text, strings.challenges, done)
      })
  )
}
