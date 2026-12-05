import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { SpeakButton } from "../../../components/speak-button.ts"
import { MemoryPlayerColors } from "../../../constants/puzzle-games.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { isWon } from "../../../engine/memory.ts"
import type { MemoryGame } from "../../../engine/memory.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { button } from "../../../styles/ui.ts"
import { MemoryMessage } from "../memory-message.ts"

export const teamName = (text: Text, team: number): string =>
  team === 0 ? text.strings.games["memory"].teamBlue : text.strings.games["memory"].teamPink

export const MoveDots = (h: Html.H<MemoryMessage>, moves: number, text: Text) =>
  h.div
    .class("flex flex-wrap items-center gap-1 min-h-4 max-w-[min(100%,420px)]")
    .attrs({ role: "img", "aria-label": plural(text, text.strings.games["memory"].moves, moves) })
    .children(
      Array.from({ length: moves }, (_, index) =>
        h.span.key(String(index)).class("size-2.5 rounded-full bg-muted/60 motion-safe:animate-swirl")
      )
    )

export const TeamToken = (h: Html.H<MemoryMessage>, game: MemoryGame<number>, team: number, text: Text) => {
  const strings = text.strings.games["memory"]
  const active = game.turn === team && !isWon(game)
  const name = teamName(text, team)
  const pairs = game.scores[team] ?? 0
  const tally = plural(text, strings.teamPairs, pairs, { team: name })
  return h.div
    .key(String(team))
    .class(
      "flex items-center gap-1.5 min-h-11 px-2.5 py-1 border-3 border-ink rounded-full text-white transition-transform duration-200 motion-reduce:transition-none",
      active ? "scale-110 shadow-hard" : "opacity-55"
    )
    .style({ background: MemoryPlayerColors[team] ?? "" })
    .attrs({ role: "img", "aria-label": active ? `${fill(strings.turnOf, { team: name })} ${tally}` : tally })
    .children(
      Icon(h, "person"),
      h.span.class("font-display text-[1.05rem] leading-none narrow:sr-only").children(name),
      h.span
        .class("flex flex-wrap gap-1 max-w-[120px]")
        .children(
          Array.from({ length: pairs }, (_, index) =>
            h.span.key(String(index)).class("size-3 rounded-full border-2 border-ink bg-sun")
          )
        )
    )
}

export const Handover = (h: Html.H<MemoryMessage>, game: MemoryGame<number>, text: Text, preferences: Preferences) => {
  const title = fill(text.strings.games["memory"].passTitle, { team: teamName(text, game.turn) })
  const strings = text.strings.games["memory"]
  const color = MemoryPlayerColors[game.turn] ?? ""
  return h.div.class("absolute inset-0 z-20 grid place-items-center p-3 bg-bg/80 backdrop-blur-[3px]").children(
    h.div
      .class(
        "flex flex-col items-center gap-4 w-[min(420px,100%)] p-6 border-4 border-ink rounded-5xl bg-card shadow-hard-8 text-center narrow:p-4 narrow:gap-3"
      )
      .attr("role", "status")
      .children(
        h.span
          .class("grid place-items-center size-20 border-4 border-ink rounded-full text-white shadow-hard-3")
          .style({ background: color })
          .children(Icon(h, "person", "size-11")),
        h.div
          .class("flex items-center justify-center gap-2")
          .children(
            h.p.class("m-0 font-display text-[1.9rem] leading-tight text-balance narrow:text-[1.5rem]").children(title),
            SpeakButton(h, { text: title, preferences, key: "handover" })
          ),
        h.p.class("m-0 text-muted leading-snug").children(strings.passBody),
        h.button
          .class(button("plain", "gap-3"), "min-h-16 px-7 rounded-3xl font-display text-[1.5rem] text-white")
          .style({ background: color })
          .attr("type", "button")
          .on("click", MemoryMessage.ClickedReady())
          .children(Icon(h, "hand", "size-8"), strings.passReady)
      )
  )
}

export const TeamTally = (h: Html.H<MemoryMessage>, game: MemoryGame<number>, text: Text) =>
  h.div.class("basis-full flex flex-wrap justify-center gap-2").children(
    Array.from({ length: game.players }, (_, team) =>
      h.span
        .key(String(team))
        .class(
          "flex items-center gap-2 px-3 py-1.5 border-3 border-ink rounded-full font-display text-[1.1rem] text-white"
        )
        .style({ background: MemoryPlayerColors[team] ?? "" })
        .children(
          Icon(h, "person"),
          plural(text, text.strings.games["memory"].teamPairs, game.scores[team] ?? 0, { team: teamName(text, team) })
        )
    )
  )
