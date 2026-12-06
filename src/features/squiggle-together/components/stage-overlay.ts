import type { View } from "@effect/ui"
import { Icon } from "../../../components/icon.ts"
import { StageChip } from "../../../components/game-kit/squiggle-stage.ts"
import { AppConfig } from "../../../config.ts"
import { PlayerTokens } from "../../../constants/squiggle-together.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import { currentPrompt, otherPlayer, turnPlayer } from "../../../engine/squiggle-together.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { button } from "../../../styles/ui.ts"
import { Game, SquiggleTogetherMessage } from "../squiggle-together-message.ts"
import type { H, SquiggleTogetherModel } from "../squiggle-together-message.ts"
import { PlayerToken } from "./player-token.ts"
import { SmallSpeaker } from "./speak-buttons.ts"
import { challengeText, playerName } from "./squiggle-lines.ts"

const config = AppConfig.squiggleTogether

const HandoverCard = (h: H, model: SquiggleTogetherModel, text: Text) => {
  const strings = text.strings.games[Game]
  const next = otherPlayer(model.squiggler)
  return h.div
    .class("absolute inset-0 z-10 grid place-items-center p-3 bg-ink/15 rounded-4xl pointer-events-auto")
    .children(
      h.div
        .class(
          "flex flex-col items-center gap-3 w-[min(360px,100%)] p-5 border-4 border-ink rounded-5xl shadow-hard-6 motion-safe:animate-swirl compact:p-4 compact:gap-2"
        )
        .style({ background: PlayerTokens[next].soft })
        .attr("role", "status")
        .children(
          h.p.class("m-0 font-display text-[1.9rem] leading-none compact:text-[1.5rem]").children(strings.passTitle),
          h.div.class("mt-5 motion-safe:animate-bounce compact:mt-4").children(PlayerToken(h, next, "big")),
          h.p
            .class("m-0 font-display text-[1.4rem] leading-tight compact:text-[1.2rem]")
            .children(fill(strings.passBody, { player: playerName(text, next) })),
          h.button
            .class(button("done", "gap-2"), "min-h-14 px-6 text-[1.2rem] font-display")
            .attrs({ type: "button" })
            .on("click", SquiggleTogetherMessage.ClickedReady())
            .children(Icon(h, "check"), strings.ready)
        )
    )
}

export const StageOverlay = (h: H, model: SquiggleTogetherModel, band: AgeBand, text: Text, voice: boolean) => {
  const strings = text.strings.games[Game]
  const speaker = voice && SmallSpeaker(h, strings.speak, SquiggleTogetherMessage.ClickedSpeak())
  const turnChip =
    model.mode === "together" &&
    (model.phase === "squiggle" || model.phase === "picture") &&
    h.div
      .class(
        "absolute top-2.5 left-2.5 flex items-center gap-2 pr-3 border-3 border-ink rounded-full shadow-hard-2 font-display text-[1rem] compact:text-[0.9rem]"
      )
      .style({ background: PlayerTokens[turnPlayer(model.phase, model.squiggler)].soft })
      .children(
        PlayerToken(h, turnPlayer(model.phase, model.squiggler), "small"),
        fill(strings.turnOf, { player: playerName(text, turnPlayer(model.phase, model.squiggler)) })
      )
  const chip: View.Input<SquiggleTogetherMessage> =
    model.phase === "squiggle" && model.strokes === 0
      ? StageChip(h, {
          place: "bottom",
          children: [Icon(h, "squiggle", "flex-none size-6"), strings.squiggleHint, speaker]
        })
      : model.phase === "picture" && band === "7-8"
        ? StageChip(h, {
            place: "bottom",
            children: [Icon(h, "sparkle", "flex-none size-6"), challengeText(text, model), speaker]
          })
        : model.phase === "picture" && model.strokes === 0
          ? StageChip(h, {
              place: "bottom",
              children: [Icon(h, "question", "flex-none size-6"), strings.pictureHint, speaker]
            })
          : model.phase === "talk"
            ? StageChip(h, {
                place: "top",
                tone: "card",
                children: [
                  Icon(h, "talk", "flex-none size-6"),
                  strings.prompts[currentPrompt(model.asked, model.round, config.prompts)],
                  speaker
                ]
              })
            : null
  const caption =
    model.phase === "finished" &&
    model.caption.trim() !== "" &&
    StageChip(h, { place: "bottom", tone: "card", children: [Icon(h, "pen", "flex-none size-6"), model.caption] })
  return [turnChip, chip, caption, model.phase === "handover" && HandoverCard(h, model, text)]
}
