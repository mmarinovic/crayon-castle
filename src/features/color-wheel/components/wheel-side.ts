import type { Html } from "@effect/ui/html"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { SideLabel, StatusBubble, ToolButton, ToolRow } from "../../../components/game-kit/learn-kit.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { PaintCorners } from "../../../constants/palette.ts"
import {
  complementOf,
  filledAtStart,
  FriendRounds,
  isFinished,
  mixedOf,
  nextLevel,
  nextTarget,
  parentsOf,
  targetsOf,
  trayOf,
  wheelColor,
  wheelFull
} from "../../../engine/color-wheel.ts"
import type { WheelColorId } from "../../../engine/color-wheel.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ColorWheelMessage } from "../color-wheel-message.ts"
import type { ColorWheelModel } from "../color-wheel-message.ts"
import { BlobTray, EmptyBlob, PaintBlob } from "./paint-tray.ts"
import { nameOf } from "./wheel-hub.ts"

const Status = (h: Html.H<ColorWheelMessage>, model: ColorWheelModel, text: Text) => {
  const strings = text.strings.games["color-wheel"]
  const dot = (id: WheelColorId, key: string) =>
    h.span
      .key(key)
      .class("flex-none size-8 border-3 border-ink rounded-full tall:size-7")
      .style({ background: wheelColor(id, PaintCorners) })
  if (model.level === "friends") {
    const asked = FriendRounds[model.friendRound]
    if (asked === undefined) {
      return null
    }
    return model.friendFound
      ? StatusBubble(h, {
          key: `found-${model.friendRound}`,
          tone: "bg-mint",
          children: [
            dot(asked, "a"),
            dot(complementOf(asked), "b"),
            h.span.key("t").children(
              fill(strings.friends, {
                color: nameOf(text, asked),
                friend: nameOf(text, complementOf(asked)).toLowerCase()
              })
            )
          ]
        })
      : StatusBubble(h, {
          key: `ask-${model.friendRound}`,
          children: [
            dot(asked, "a"),
            h.span.key("t").children(fill(strings.findFriend, { color: nameOf(text, asked) }))
          ]
        })
  }
  const mixed = mixedOf(model.bowl)
  if (model.notice === "made" && mixed !== null) {
    return StatusBubble(h, {
      key: `made-${mixed}`,
      tone: "bg-mint",
      children: [
        h.span
          .key("t")
          .class("flex flex-col gap-1.5")
          .children(
            h.span
              .class("flex items-center gap-1.5 font-display")
              .attr("aria-hidden", "true")
              .children(
                ...model.bowl.flatMap((paint, index) => [dot(paint, `p${index}`), index === 0 ? "+" : "="]),
                dot(mixed, "a")
              ),
            h.span.children(fill(strings.made, { color: nameOf(text, mixed).toLowerCase() }))
          )
      ]
    })
  }
  if (model.notice === "same" || model.notice === "already") {
    return StatusBubble(h, {
      key: `notice-${model.notice}-${model.wiggles}-${model.sparkleKey}`,
      children: [model.notice === "same" ? strings.sameColor : strings.already]
    })
  }
  if (model.fresh !== null && !filledAtStart(model.level ?? "primaries").includes(model.fresh)) {
    return StatusBubble(h, {
      key: `fresh-${model.fresh}`,
      tone: "bg-mint",
      children: [dot(model.fresh, "a"), h.span.key("t").children(`${nameOf(text, model.fresh)}!`)]
    })
  }
  return null
}

export const Side = (h: Html.H<ColorWheelMessage>, model: ColorWheelModel, text: Text) => {
  const strings = text.strings.games["color-wheel"]
  const level = model.level ?? "primaries"
  const finished = isFinished(model)
  const hintTarget = model.hint ? nextTarget(model) : null
  if (finished) {
    const last = level === "friends"
    const next = nextLevel(level)
    return [
      FinishCard(h, {
        look: "panel",
        title: wheelFull(model) && (last || level === "tertiaries") ? strings.wheelDone : strings.levelDone,
        actions: [
          next !== undefined &&
            ToolButton(h, {
              icon: "sparkle",
              label: strings.next,
              message: ColorWheelMessage.ClickedNext(),
              tone: "primary"
            }),
          wheelFull(model) &&
            ToolButton(h, { icon: "spin", label: strings.spin, message: ColorWheelMessage.ClickedSpin() }),
          ToolButton(h, { icon: "undo", label: strings.again, message: ColorWheelMessage.ClickedAgain() }),
          ToolButton(h, {
            icon: "grid",
            label: strings.allLevels,
            message: ColorWheelMessage.ClickedAllLevels(),
            tone: next === undefined ? "done" : "plain"
          })
        ]
      })
    ]
  }
  const tray = trayOf(model)
  const targets = level === "friends" ? FriendRounds : targetsOf(level)
  const done = level === "friends" ? model.friendRound : targets.filter((id) => model.placed.includes(id)).length
  const hintedParents =
    level === "secondaries" && hintTarget !== null && mixedOf(model.bowl) === null ? (parentsOf(hintTarget) ?? []) : []
  return [
    Status(h, model, text),
    tray.length > 0 && SideLabel(h, strings.tray),
    tray.length > 0 &&
      BlobTray(h, strings.tray).children(
        tray.map((id) =>
          model.placed.includes(id) && level !== "secondaries"
            ? EmptyBlob(h, id)
            : PaintBlob(h, {
                id,
                color: wheelColor(id, PaintCorners),
                label: fill(strings.paint, { color: nameOf(text, id) }),
                caption: nameOf(text, id),
                selected: model.selected === id,
                hinted: hintTarget === id || hintedParents.some((parent) => parent === id),
                message: ColorWheelMessage.PickedPaint({ item: id })
              })
        )
      ),
    RoundDots(h, {
      look: "dots",
      done,
      total: targets.length,
      label: fill(strings.progress, { done, total: targets.length })
    }),
    ToolRow(h, [
      ToolButton(h, { icon: "bulb", label: strings.hint, message: ColorWheelMessage.ClickedHint(), glow: model.hint }),
      level === "secondaries" &&
        ToolButton(h, {
          icon: "trash",
          label: strings.emptyBowl,
          message: ColorWheelMessage.ClickedEmptyBowl(),
          disabled: model.bowl.length === 0
        }),
      ToolButton(h, {
        icon: "grid",
        label: strings.allLevels,
        message: ColorWheelMessage.ClickedAllLevels(),
        iconOnlyWhenTall: true
      })
    ])
  ]
}
