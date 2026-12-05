import { PlayerTokens } from "../../../constants/squiggle-together.ts"
import { turnPlayer } from "../../../engine/squiggle-together.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { Game } from "../squiggle-together-message.ts"
import type { H, SquiggleTogetherModel } from "../squiggle-together-message.ts"
import { CastleToken, PlayerToken } from "./player-token.ts"
import { playerName } from "./squiggle-lines.ts"

export const TurnCard = (h: H, model: SquiggleTogetherModel, text: Text) => {
  const strings = text.strings.games[Game]
  const player = turnPlayer(model.phase, model.squiggler)
  return h.div
    .class("flex items-center gap-3 p-2 border-3 border-ink rounded-3xl")
    .style({ background: model.mode === "solo" ? "" : PlayerTokens[player].soft })
    .children(
      model.mode === "solo" ? CastleToken(h, "medium") : PlayerToken(h, player, "medium"),
      h.div
        .class("flex flex-col min-w-0")
        .children(
          h.span
            .class("font-display text-[1.3rem] leading-tight")
            .children(
              model.mode === "solo" ? strings.solo : fill(strings.turnOf, { player: playerName(text, player) })
            ),
          h.span
            .class("text-muted text-[0.92rem] leading-snug")
            .children(
              model.phase === "squiggle"
                ? strings.squiggleHint
                : model.phase === "talk"
                  ? strings.talkTitle
                  : strings.pictureHint
            )
        )
    )
}
