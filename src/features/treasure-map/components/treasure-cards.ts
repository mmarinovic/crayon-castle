import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { FinishCard, TrophyRow } from "../../../components/game-kit/finish-card.ts"
import { ReadyCard } from "../../../components/game-kit/session-cards.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../../config.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { TreasureMapMessage } from "../treasure-map-message.ts"
import type { TreasureMapModel } from "../treasure-map-message.ts"

type H = Html.H<TreasureMapMessage>

const config = AppConfig.treasureMap

export const TreasureStatus = (h: H, model: TreasureMapModel, level: number, text: Text) => {
  const strings = text.strings.games["treasure-map"]
  const found = Math.min(model.played, config.roundsPerSession)
  return h.div.class(ui.statusBar).children(
    h.div
      .class("flex items-center gap-2 flex-none")
      .children(
        Icon(h, "map", "flex-none size-6 compact:size-5"),
        LevelMeter(h, { look: "pips", level, max: config.levels.length, label: fill(strings.level, { level }) })
      ),
    model.mode === "find"
      ? RoundDots(h, {
          look: "icons",
          icon: "chest",
          done: found,
          total: config.roundsPerSession,
          label: plural(text, strings.found, found)
        })
      : h.span
          .class("inline-flex items-center gap-1.5 font-display text-[1.1rem] compact:text-base")
          .children(Icon(h, "players", "size-6"), strings.hide)
  )
}

export const PassCard = (h: H, model: TreasureMapModel, text: Text) => {
  const strings = text.strings.games["treasure-map"]
  const toGrownUp = model.hider === "child"
  return h.div.class("absolute inset-0 z-10 grid place-items-center bg-grape/85 rounded-5xl").children(
    h.div
      .class(
        `flex flex-col items-center gap-3 w-[min(420px,calc(100%-24px))] p-5 ${ui.popup} motion-safe:animate-swirl text-center`
      )
      .attr("role", "status")
      .children(
        h.div
          .class("grid place-items-center size-20 border-3 border-ink rounded-full bg-butter")
          .children(Icon(h, "players", "size-11")),
        h.p
          .class("m-0 font-display text-[1.45rem] leading-tight text-balance compact:text-[1.2rem]")
          .children(toGrownUp ? strings.pass : strings.passGrownUp),
        BigButton(h, {
          icon: "check",
          label: toGrownUp ? strings.readyGrownUp : strings.readyChild,
          message: TreasureMapMessage.ClickedReady(),
          tone: "primary"
        })
      )
  )
}

export const FoundCard = (h: H, model: TreasureMapModel, text: Text) => {
  const strings = text.strings.games["treasure-map"]
  return FinishCard(h, {
    look: "bottom",
    title: model.said,
    actions: [
      BigButton(h, {
        icon: "players",
        label: model.hider === "child" ? strings.swap : strings.again,
        message: TreasureMapMessage.ClickedSwap(),
        tone: "primary"
      }),
      BigButton(h, { icon: "map", label: strings.findGame, message: TreasureMapMessage.ClickedPlay() }),
      BigButton(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: TreasureMapMessage.ClickedBack(),
        tone: "done"
      })
    ]
  })
}

export const StartCard = (h: H, text: Text) => {
  const strings = text.strings.games["treasure-map"]
  return ReadyCard(h, {
    backdrop: "z-10 bg-ink/25 rounded-5xl",
    width: "w-[min(420px,calc(100%-24px))]",
    play: { icon: "play", label: strings.play, message: TreasureMapMessage.ClickedPlay() },
    other: { icon: "players", label: strings.hide, message: TreasureMapMessage.ClickedHideMode() },
    together: strings.together
  })
}

export const DoneCard = (h: H, model: TreasureMapModel, text: Text) => {
  const strings = text.strings.games["treasure-map"]
  return FinishCard(h, {
    look: "board",
    backdrop: "z-10 bg-ink/25 rounded-5xl",
    art: TrophyRow(h, { count: config.roundsPerSession, icon: "chest" }),
    title: plural(text, strings.won, model.played),
    detail: strings.wonPath,
    levelUp: model.change === "up" ? strings.levelUp : null,
    actions: [
      BigButton(h, { icon: "map", label: strings.next, message: TreasureMapMessage.ClickedNext(), tone: "primary" }),
      BigButton(h, { icon: "players", label: strings.hide, message: TreasureMapMessage.ClickedHideMode() }),
      BigButton(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: TreasureMapMessage.ClickedBack(),
        tone: "done"
      })
    ]
  })
}
