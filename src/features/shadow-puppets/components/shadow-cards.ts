import type { Html } from "@effect/ui/html"
import { FinishCard, TrophyRow } from "../../../components/game-kit/finish-card.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { ReadyCard } from "../../../components/game-kit/session-cards.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { Game, ShadowPuppetsMessage, config } from "../shadow-puppets-message.ts"
import type { ShadowPuppetsModel } from "../shadow-puppets-message.ts"

export const ShadowReady = (h: Html.H<ShadowPuppetsMessage>, text: Text) =>
  ReadyCard(h, {
    backdrop: "z-20 bg-ink/35 rounded-4xl p-2",
    width: "w-[min(420px,100%)]",
    play: {
      icon: "lantern",
      label: text.strings.games[Game].play,
      message: ShadowPuppetsMessage.ClickedPlay()
    },
    other: {
      icon: "sparkle",
      label: text.strings.games[Game].show,
      message: ShadowPuppetsMessage.ClickedShow()
    },
    together: text.strings.games[Game].together
  })

export const ShadowDone = (h: Html.H<ShadowPuppetsMessage>, model: ShadowPuppetsModel, text: Text) =>
  FinishCard(h, {
    look: "board",
    backdrop: "z-20 bg-ink/35 rounded-4xl",
    art: TrophyRow(h, { count: config.challengesPerSession, icon: "bulb" }),
    title: plural(text, text.strings.games[Game].won, model.played),
    detail: text.strings.games[Game].wonWhy,
    levelUp: model.change === "up" ? text.strings.games[Game].levelUp : null,
    actions: [
      BigButton(h, {
        icon: "lantern",
        label: text.strings.games[Game].next,
        message: ShadowPuppetsMessage.ClickedNext(),
        tone: "primary"
      }),
      BigButton(h, {
        icon: "sparkle",
        label: text.strings.games[Game].show,
        message: ShadowPuppetsMessage.ClickedShow()
      }),
      BigButton(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: ShadowPuppetsMessage.ClickedBack(),
        tone: "done"
      })
    ]
  })
