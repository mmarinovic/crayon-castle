import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { InkPalettes } from "../../../constants/ink-press.ts"
import { inkColor } from "../../../engine/ink-press.ts"
import type { StartedLevelSession } from "../../../engine/level-session.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { AgeChip } from "../../../components/game-kit/age-chip.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { InkPressMessage } from "../ink-press-message.ts"
import type { InkPressModel } from "../ink-press-message.ts"

const Game = "ink-press" as const

export const InkTopBar = (
  h: Html.H<InkPressMessage>,
  model: InkPressModel,
  session: StartedLevelSession,
  table: { readonly waiting: boolean; readonly matched: boolean },
  text: Text
) => {
  const strings = text.strings.games[Game]
  const latest = model.fresh
  const ready = table.matched && model.phase === "play"
  return h.div.class("flex items-center gap-2.5 min-w-0 compact:gap-2").children(
    LevelMeter(h, {
      look: "streak",
      level: session.level,
      wins: session.wins,
      upAfter: AppConfig.inkPress.ladder.upAfter,
      label: fill(strings.level, { level: session.level })
    }),
    ready
      ? h.p
          .key("ready")
          .class(
            "m-0 flex-1 min-w-0 flex items-center gap-2 px-3 py-1.5 min-h-12 border-2 border-ink rounded-full bg-mint font-display text-[1.05rem] leading-tight compact:text-[0.9rem]"
          )
          .attr("role", "status")
          .children(Icon(h, "check", "size-5 flex-none"), strings.ready)
      : latest !== null && model.tries === 0
        ? h.p
            .key(`fresh-${latest}`)
            .class(
              "m-0 flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 min-h-12 border-2 border-ink rounded-full bg-card text-[1rem] leading-tight compact:text-[0.88rem]"
            )
            .attr("role", "status")
            .children(
              h.span
                .class("flex-none size-8 rounded-full border-2 border-ink motion-safe:animate-swirl")
                .style({ background: inkColor(latest, InkPalettes) }),
              strings.newColor
            )
        : h.p
            .class(
              "m-0 flex-1 min-w-0 flex items-center gap-2 px-3 py-1.5 min-h-12 border-2 border-ink rounded-full bg-butter text-[0.98rem] leading-tight text-balance compact:text-[0.85rem] compact:px-2.5"
            )
            .children(
              Icon(h, table.waiting ? "layers" : "spin", "size-5 flex-none"),
              model.tries > 0 ? strings.almost : table.waiting ? strings.dragHere : strings.turnHint
            ),
    AgeChip(h, {
      variant: "cycle",
      look: "lilac",
      band: session.band,
      label: strings.agesBand,
      pick: (band) => InkPressMessage.PickedAge({ band })
    })
  )
}
