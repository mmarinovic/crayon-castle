import type { Html } from "@effect/ui/html"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import { SideLabel, StatusBubble, ToolButton, ToolRow } from "../../../components/game-kit/learn-kit.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../../config.ts"
import {
  dealItems,
  isRoundFinished,
  isSortLevel,
  nextWarmCoolLevel,
  paletteFor,
  pictureSide,
  temperatureOf
} from "../../../engine/warm-and-cool.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { WarmAndCoolMessage, warmCoolRules } from "../warm-and-cool-message.ts"
import type { WarmAndCoolModel } from "../warm-and-cool-message.ts"
import { crayonName, strings, temperatureLabel } from "./color-words.ts"

const config = AppConfig.warmAndCool

const CrayonGrid = (h: Html.H<WarmAndCoolMessage>, model: WarmAndCoolModel, text: Text) =>
  h.div
    .class(
      "grid grid-cols-4 gap-2 justify-items-center tall:grid-cols-[repeat(auto-fill,minmax(44px,1fr))] tall:gap-1.5"
    )
    .attrs({ role: "group", "aria-label": text.strings.ui.crayons })
    .children(
      paletteFor(pictureSide(model.level), config.bounds, config.pictureCrayons).map((color) => {
        const missed = model.missed === color
        const button = h.button
          .key(`${color}-${missed ? model.oops : 0}`)
          .class(
            "size-13 border-3 border-ink rounded-full transition-transform duration-120 active:scale-90 aria-pressed:scale-110 aria-pressed:shadow-picked motion-reduce:transition-none tall:size-11"
          )
          .style({ background: color })
          .attrs({
            type: "button",
            "aria-label": crayonName(text, color),
            "aria-pressed": String(model.crayon === color)
          })
          .on("click", WarmAndCoolMessage.PickedCrayon({ color }))
        return missed ? button.onMount(animate("wobble")) : button
      })
    )

const Dot = (h: Html.H<WarmAndCoolMessage>, color: string) =>
  h.span.key("dot").class("flex-none size-8 border-3 border-ink rounded-full tall:size-7").style({ background: color })

const Missed = (h: Html.H<WarmAndCoolMessage>, model: WarmAndCoolModel, text: Text) => {
  const s = strings(text)
  const level = model.level
  if (model.missed === null || level === null) {
    return null
  }
  const color = isSortLevel(level)
    ? dealItems(level, model.seed, config.roundSize).find((candidate) => candidate.id === model.missed)?.color
    : model.missed
  if (color === undefined) {
    return null
  }
  const warm = temperatureOf(color, config.bounds) === "warm"
  return StatusBubble(h, {
    key: `missed-${model.oops}`,
    tone: warm ? "bg-sun" : "bg-baby",
    children: [
      Dot(h, color),
      h.span
        .key("t")
        .children(
          isSortLevel(level)
            ? warm
              ? s.wrongWarm
              : s.wrongCool
            : pictureSide(level) === "warm"
              ? s.notWarm
              : s.notCool
        )
    ]
  })
}

const Status = (h: Html.H<WarmAndCoolMessage>, model: WarmAndCoolModel, text: Text) => {
  const s = strings(text)
  const item =
    model.last === null || model.level === null
      ? undefined
      : dealItems(model.level, model.seed, config.roundSize).find((candidate) => candidate.id === model.last)
  if (item === undefined) {
    return null
  }
  const temperature = temperatureOf(item.color, config.bounds)
  return StatusBubble(h, {
    key: `last-${item.id}`,
    tone: temperature === "warm" ? "bg-sun" : temperature === "cool" ? "bg-baby" : "bg-blush",
    children: [
      Dot(h, item.color),
      h.span
        .key("t")
        .children(model.level === "tricky" && temperature === "between" ? s.either : temperatureLabel(text, item.color))
    ]
  })
}

export const SidePanel = (h: Html.H<WarmAndCoolMessage>, model: WarmAndCoolModel, text: Text) => {
  const s = strings(text)
  const level = model.level ?? "basics"
  if (isRoundFinished(model, warmCoolRules)) {
    const next = nextWarmCoolLevel(level)
    return [
      FinishCard(h, {
        look: "panel",
        title: isSortLevel(level) ? s.sorted : pictureSide(level) === "warm" ? s.warmDone : s.coolDone,
        actions: [
          next !== undefined &&
            ToolButton(h, {
              icon: "sparkle",
              label: s.next,
              message: WarmAndCoolMessage.ClickedNext(),
              tone: "primary"
            }),
          ToolButton(h, { icon: "undo", label: s.again, message: WarmAndCoolMessage.ClickedAgain() }),
          ToolButton(h, {
            icon: "grid",
            label: s.allLevels,
            message: WarmAndCoolMessage.ClickedAllLevels(),
            tone: next === undefined ? "done" : "plain"
          })
        ]
      })
    ]
  }
  if (isSortLevel(level)) {
    const done = model.landed.length
    return [
      Missed(h, model, text) ?? Status(h, model, text),
      RoundDots(h, {
        look: "dots",
        done,
        total: config.roundSize,
        label: fill(s.progress, { done, total: config.roundSize })
      }),
      ToolRow(h, [
        ToolButton(h, { icon: "bulb", label: s.hint, message: WarmAndCoolMessage.ClickedHint(), glow: model.hint }),
        ToolButton(h, {
          icon: "grid",
          label: s.allLevels,
          message: WarmAndCoolMessage.ClickedAllLevels(),
          iconOnlyWhenTall: true
        })
      ])
    ]
  }
  const painted = model.fills.filter((color) => color !== "").length
  return [
    Missed(h, model, text),
    SideLabel(h, text.strings.ui.crayons),
    CrayonGrid(h, model, text),
    RoundDots(h, {
      look: "dots",
      done: painted,
      total: model.fills.length,
      label: fill(s.progress, { done: painted, total: model.fills.length })
    }),
    ToolRow(h, [
      ToolButton(h, { icon: "undo", label: text.strings.ui.startOver, message: WarmAndCoolMessage.ClickedAgain() }),
      ToolButton(h, {
        icon: "grid",
        label: s.allLevels,
        message: WarmAndCoolMessage.ClickedAllLevels(),
        iconOnlyWhenTall: true
      })
    ])
  ]
}
