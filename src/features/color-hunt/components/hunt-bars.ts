import type { Html } from "@effect/ui/html"
import { SpeakButton } from "../../../components/speak-button.ts"
import { Icon } from "../../../components/icon.ts"
import { HuntPaints } from "../../../constants/color-hunt.ts"
import type { HuntColor } from "../../../constants/color-hunt.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { matchingObjects, objectsLeft } from "../../../engine/color-hunt.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { OrientedLayout } from "../../../components/oriented.ts"
import { ColorHuntMessage } from "../color-hunt-message.ts"
import type { ColorHuntModel, HuntRound } from "../color-hunt-message.ts"
import { HuntBoard } from "./hunt-board.ts"

const Game = "color-hunt" as const

const nothingCheering: ReadonlyArray<number> = []

const colorName = (text: Text, color: HuntColor): string => text.strings.games[Game].colors[color]

const Bubble = (h: Html.H<ColorHuntMessage>, color: HuntColor, spoken: number, cheering: boolean) => {
  const paint = HuntPaints[color]
  return h.span
    .key(`bubble-${color}-${spoken}`)
    .class(
      "relative grid place-items-center flex-none size-[68px] border-4 border-ink rounded-full shadow-hard-3 motion-safe:animate-swirl compact:size-14"
    )
    .style({ background: paint.fill })
    .attr("aria-hidden", "true")
    .children(
      h.span.class("absolute left-[18%] top-[14%] w-[30%] h-[22%] rounded-full bg-white/70 -rotate-30"),
      cheering && h.span.class("relative text-sun").children(Icon(h, "sparkle", "size-9 motion-safe:animate-spin"))
    )
}

const LeftDots = (
  h: Html.H<ColorHuntMessage>,
  colors: ReadonlyArray<HuntColor>,
  found: ReadonlyArray<number>,
  target: HuntColor,
  text: Text
) => {
  const matching = matchingObjects(colors, target)
  const left = objectsLeft(colors, found, target).length
  const paint = HuntPaints[target]
  const done = matching.length - left
  return h.div
    .class("flex flex-wrap items-center justify-center gap-1.5 max-w-[220px] compact:gap-1")
    .attrs({ role: "img", "aria-label": plural(text, text.strings.games[Game].left, left) })
    .children(
      matching.map((_, index) =>
        h.span
          .key(`dot-${index}-${index < done ? "on" : "off"}`)
          .class(
            "grid place-items-center size-6 border-3 border-ink rounded-full compact:size-5",
            index < done ? "motion-safe:animate-swirl" : "bg-card"
          )
          .style(index < done ? { background: paint.fill } : {})
          .children(index < done && Icon(h, "check", "size-3.5 text-ink"))
      )
    )
}

const RoundPips = (h: Html.H<ColorHuntMessage>, targets: ReadonlyArray<HuntColor>, round: number, between: boolean) =>
  h.div
    .class("flex items-center gap-1.5")
    .attr("aria-hidden", "true")
    .children(
      targets.map((color, index) => {
        const done = index < round || (index === round && between)
        return h.span
          .key(`pip-${index}`)
          .class(
            "grid place-items-center size-8 border-3 border-ink rounded-full font-display text-[0.95rem] compact:size-7",
            index === round && !between ? "bg-sun scale-110" : done ? "" : "bg-snow"
          )
          .style(done ? { background: HuntPaints[color].fill } : {})
          .children(done ? Icon(h, "check", "size-4") : String(index + 1))
      })
    )

const barFrame = `flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-h-[88px] px-3 py-2 ${ui.tray} compact:justify-center compact:min-h-0 compact:px-2 compact:py-1.5 compact:gap-x-2`

export const WonBar = (h: Html.H<ColorHuntMessage>, round: HuntRound, text: Text) =>
  h.div
    .class(barFrame)
    .children(
      h.div
        .class("flex items-center gap-3 min-w-0 compact:gap-2")
        .children(
          h.span
            .class(
              "grid place-items-center flex-none size-[68px] border-4 border-ink rounded-full bg-sun shadow-hard-3 motion-safe:animate-swirl compact:size-14"
            )
            .children(Icon(h, "sparkle", "size-9")),
          h.p
            .class("m-0 font-display text-[1.6rem] leading-tight text-balance compact:text-[1.2rem]")
            .children(text.strings.games[Game].won)
        ),
      RoundPips(h, round.deal.targets, round.deal.targets.length, false)
    )

export const TargetBar = (
  h: Html.H<ColorHuntMessage>,
  model: ColorHuntModel,
  round: HuntRound,
  target: HuntColor,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games[Game]
  const name = colorName(text, target)
  return h.div.class(barFrame).children(
    h.div
      .class("flex items-center gap-3 min-w-0 compact:gap-2")
      .attrs({ role: "status", "aria-live": "polite", "data-target": target })
      .children(
        Bubble(h, target, model.spoken, model.between),
        h.p
          .key(`name-${target}-${model.between ? "yes" : "find"}`)
          .class("m-0 font-display text-[1.7rem] leading-none motion-safe:animate-swirl compact:text-[1.35rem]")
          .attr(
            "aria-label",
            model.between ? fill(strings.great, { color: name }) : fill(strings.find, { color: name })
          )
          .children(model.between ? fill(strings.great, { color: name }) : name),
        SpeakButton(h, { text: fill(strings.find, { color: name }), preferences, key: "target" })
      ),
    h.div
      .class("flex items-center gap-3 compact:gap-2")
      .children(
        LeftDots(h, round.deal.colors, model.found, target, text),
        round.deal.targets.length > 1 && RoundPips(h, round.deal.targets, model.round, model.between)
      )
  )
}

export const SceneStage = (
  h: Html.H<ColorHuntMessage>,
  model: ColorHuntModel,
  round: HuntRound,
  target: HuntColor | null,
  text: Text
) => {
  const strings = text.strings.games[Game]
  const label = fill(strings.sceneLabel, {
    scene: strings.scenes[round.level.scene],
    color: target === null ? "" : colorName(text, target)
  })
  const cheering = target !== null && model.between ? matchingObjects(round.deal.colors, target) : nothingCheering
  const onTap = target === null || model.between ? null : (index: number) => ColorHuntMessage.ClickedThing({ index })
  const board = (wide: boolean) =>
    HuntBoard(h, {
      scene: round.level.scene,
      wide,
      things: round.things(wide),
      colors: round.deal.colors,
      found: model.found,
      cheering,
      hint: model.hint,
      wrong: model.wrong,
      wiggles: model.wiggles,
      label,
      thingLabel: (index) => fill(strings.object, { number: index + 1 }),
      onTap
    })
  return h.div
    .class("relative flex-1 min-h-0 w-full grid place-items-center @container-size")
    .children(
      h.div
        .class(
          "overflow-hidden border-4 border-ink rounded-5xl shadow-hard-5 bg-card aspect-[3/2] w-[min(100cqw,calc(100cqh*1.5))] tall:aspect-[2/3] tall:w-[min(100cqw,calc(100cqh*0.6667))] compact:rounded-3xl compact:shadow-hard-3"
        )
        .children(
          OrientedLayout(
            h,
            h.div.key("wide").class("size-full tall:hidden").children(board(true)),
            h.div.key("tall").class("hidden size-full tall:block").children(board(false))
          )
        )
    )
}
