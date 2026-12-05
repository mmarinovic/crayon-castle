import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { waitsForNext } from "../../../engine/sneaky-shades.ts"
import type { ShadeRound } from "../../../engine/sneaky-shades.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { StatusBubble, ToolButton, ToolRow } from "../../../components/game-kit/learn-kit.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { SneakyShadesMessage } from "../sneaky-shades-message.ts"
import type { SneakyShadesModel } from "../sneaky-shades-message.ts"
import { TrickIcons } from "./trick-picker.ts"

type H = Html.H<SneakyShadesMessage>

const config = AppConfig.sneakyShades

const strings = (text: Text) => text.strings.games["sneaky-shades"]

const statusText = (model: SneakyShadesModel, current: ShadeRound, text: Text): string => {
  const s = strings(text)
  if (current.kind === "spot") {
    return model.solved ? s.found : model.misses.length > 0 ? s.lookAgain : s.tips.spot
  }
  if (current.kind === "vanish") {
    return model.solved ? s.vanished : model.tries > 0 ? s.keepSliding : s.tips.vanish
  }
  if (current.kind === "twins") {
    if (model.guess === null) {
      return s.tips.twins
    }
    if (!model.joined) {
      return s.dragHint
    }
    return model.outcome === "success" ? s.twinsRight : current.round.same ? s.twinsSame : s.twinsDifferent
  }
  if (current.kind === "lamp") {
    return model.lampPick === null ? s.tips.lamp : model.outcome === "success" ? s.lampRight : s.lampTricked
  }
  return model.solved ? s.craftDone : model.touched ? s.craftMore : s.tips.craft
}

export const ShadePanel = (h: H, model: SneakyShadesModel, current: ShadeRound, text: Text) => {
  const s = strings(text)
  if (model.screen === "done") {
    return [
      FinishCard(h, {
        look: "panel",
        title: s.finished,
        actions: [
          ToolButton(h, {
            icon: "shuffle",
            label: s.playAgain,
            message: SneakyShadesMessage.ClickedPlayAgain(),
            tone: "primary"
          }),
          ToolButton(h, { icon: "grid", label: s.allTricks, message: SneakyShadesMessage.ClickedAllTricks() })
        ]
      })
    ]
  }
  const showNext = model.solved && waitsForNext(current.kind) && (current.kind !== "twins" || model.joined)
  const canJoin = current.kind === "twins" && model.guess !== null && !model.joined
  return [
    StatusBubble(h, {
      key: `status-${model.round}-${model.solved}-${model.guess ?? ""}-${model.joined}-${model.misses.length}`,
      tone: model.solved ? "bg-mint" : "bg-butter",
      children: [
        h.span
          .class("grid place-items-center flex-none size-10 rounded-full border-3 border-ink bg-card")
          .children(Icon(h, TrickIcons[current.kind], "size-6")),
        h.span.class("min-w-0").children(statusText(model, current, text))
      ]
    }),
    RoundDots(h, {
      look: "dots",
      done: model.outcomes.length,
      total: config.sessionRounds,
      label: fill(s.rounds, { done: Math.min(config.sessionRounds, model.round + 1), total: config.sessionRounds })
    }),
    showNext
      ? ToolRow(h, [
          ToolButton(h, {
            icon: "play",
            label: s.next,
            message: SneakyShadesMessage.ClickedNext(),
            tone: "primary",
            glow: true
          })
        ])
      : canJoin
        ? ToolRow(h, [
            ToolButton(h, {
              icon: "cards",
              label: s.join,
              message: SneakyShadesMessage.ClickedJoin(),
              tone: "primary",
              glow: true
            })
          ])
        : ToolRow(h, [
            ToolButton(h, {
              icon: "bulb",
              label: s.hint,
              message: SneakyShadesMessage.ClickedHint(),
              disabled: model.solved || current.kind === "twins" || current.kind === "lamp",
              glow: model.hint && !model.solved
            }),
            ToolButton(h, {
              icon: "shuffle",
              label: s.skip,
              message: SneakyShadesMessage.ClickedSkip(),
              disabled: model.solved,
              iconOnlyWhenTall: true
            }),
            ToolButton(h, {
              icon: "grid",
              label: s.allTricks,
              message: SneakyShadesMessage.ClickedAllTricks(),
              iconOnlyWhenTall: true
            })
          ])
  ]
}
