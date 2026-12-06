import type { Html } from "@effect/ui/html"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { SideLabel, StatusBubble, ToolButton, ToolRow } from "../../../components/game-kit/learn-kit.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../../config.ts"
import { MatchRounds, ShadeHueIds, shadeHueColor } from "../../../constants/light-and-dark.ts"
import { dropCount, nextJarCount } from "../../../engine/light-and-dark.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { LightAndDarkMessage } from "../light-and-dark-message.ts"
import type { LightAndDarkModel, ShadeLab } from "../light-and-dark-message.ts"

const config = AppConfig.lightAndDark

const HuePicker = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, text: Text) =>
  h.div
    .class("grid grid-cols-4 gap-2 justify-items-center")
    .attrs({ role: "group", "aria-label": text.strings.games["light-and-dark"].pickColor })
    .children(
      ShadeHueIds.map((hue) =>
        h.button
          .key(hue)
          .class(
            "size-12 border-3 border-ink rounded-full transition-transform duration-120 active:scale-90 aria-pressed:scale-110 aria-pressed:shadow-picked motion-reduce:transition-none"
          )
          .style({ background: shadeHueColor(hue) })
          .attrs({ type: "button", "aria-label": text.strings.crayons[hue], "aria-pressed": String(model.hue === hue) })
          .on("click", LightAndDarkMessage.PickedHue({ hue }))
      )
    )

const Status = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, text: Text) => {
  const s = text.strings.games["light-and-dark"]
  if (model.mode === "make") {
    const full = dropCount(model.drops) >= config.maxDrops
    return full
      ? StatusBubble(h, { key: "full", children: [s.full] })
      : model.lastDrop === null
        ? StatusBubble(h, {
            key: `poured-${model.shelf.length}`,
            children: [
              fill(s.poured, { done: Math.min(model.shelf.length, config.ladderGoal), total: config.ladderGoal })
            ]
          })
        : StatusBubble(h, {
            key: `drop-${model.dropKey}`,
            tone: model.lastDrop === "white" ? "bg-card" : "bg-ink text-white",
            children: [model.lastDrop === "white" ? s.tint : s.shade]
          })
  }
  if (model.mode === "match") {
    if (lab.feeling === "close") {
      return StatusBubble(h, { key: `close-${model.dropKey}`, children: [s.close] })
    }
    return lab.advice === null
      ? null
      : StatusBubble(h, {
          key: `advice-${model.dropKey}`,
          children: [lab.advice === "white" ? s.tooDark : lab.advice === "black" ? s.tooLight : s.tryAgain]
        })
  }
  return null
}

const AllModesButton = (h: Html.H<LightAndDarkMessage>, text: Text) =>
  ToolButton(h, {
    icon: "grid",
    label: text.strings.games["light-and-dark"].allModes,
    message: LightAndDarkMessage.ClickedAllModes(),
    iconOnlyWhenTall: true
  })

const FinishedSide = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, text: Text) => {
  const s = text.strings.games["light-and-dark"]
  const more =
    model.mode === "make"
      ? false
      : model.mode === "order"
        ? nextJarCount(config.orderCounts, model.jarCount) !== undefined
        : model.round + 1 < MatchRounds.length
  return [
    FinishCard(h, {
      look: "panel",
      title: model.mode === "order" ? s.lineDone : model.mode === "make" ? s.shelfDone : s.matched,
      actions: [
        more &&
          ToolButton(h, {
            icon: "sparkle",
            label: s.next,
            message: LightAndDarkMessage.ClickedNext(),
            tone: "primary"
          }),
        ToolButton(h, { icon: "undo", label: s.again, message: LightAndDarkMessage.ClickedAgain() }),
        ToolButton(h, {
          icon: "grid",
          label: s.allModes,
          message: LightAndDarkMessage.ClickedAllModes(),
          tone: more ? "plain" : "done"
        })
      ]
    })
  ]
}

const MakeSide = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, text: Text) => {
  const s = text.strings.games["light-and-dark"]
  return [
    Status(h, model, lab, text),
    SideLabel(h, s.pickColor),
    HuePicker(h, model, text),
    ToolRow(h, [
      ToolButton(h, {
        icon: "pot",
        label: s.pour,
        message: LightAndDarkMessage.ClickedPour(),
        tone: "primary",
        glow: dropCount(model.drops) > 0
      })
    ]),
    ToolRow(h, [
      ToolButton(h, { icon: "undo", label: text.strings.ui.startOver, message: LightAndDarkMessage.ClickedAgain() }),
      AllModesButton(h, text)
    ])
  ]
}

const OrderSide = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, text: Text) => {
  const s = text.strings.games["light-and-dark"]
  return [
    SideLabel(h, plural(text, s.jars, model.jarCount)),
    h.div
      .class("flex justify-center gap-1.5")
      .attrs({ role: "group", "aria-label": s.tips.order })
      .children(
        config.orderCounts.map((count) =>
          h.button
            .key(String(count))
            .class(
              "grid place-items-center size-12 border-3 border-ink rounded-2xl bg-snow font-display text-[1.2rem] shadow-hard-2 transition-transform duration-120 active:translate-0.5 active:shadow-press aria-pressed:bg-sun motion-reduce:transition-none tall:size-11"
            )
            .attrs({
              type: "button",
              "aria-label": plural(text, s.jars, count),
              "aria-pressed": String(model.jarCount === count)
            })
            .on("click", LightAndDarkMessage.PickedJarCount({ count }))
            .children(String(count))
        )
      ),
    ToolRow(h, [
      ToolButton(h, { icon: "bulb", label: s.hint, message: LightAndDarkMessage.ClickedHint(), glow: model.hint }),
      AllModesButton(h, text)
    ])
  ]
}

const MatchSide = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, text: Text) => {
  const s = text.strings.games["light-and-dark"]
  return [
    Status(h, model, lab, text),
    RoundDots(h, {
      look: "dots",
      done: model.round,
      total: MatchRounds.length,
      label: fill(s.progress, { done: model.round, total: MatchRounds.length })
    }),
    ToolRow(h, [
      ToolButton(h, {
        icon: "bulb",
        label: s.hint,
        message: LightAndDarkMessage.ClickedHint(),
        glow: model.step !== null
      }),
      ToolButton(h, {
        icon: "trash",
        label: s.empty,
        message: LightAndDarkMessage.ClickedEmpty(),
        disabled: dropCount(model.drops) === 0,
        glow: model.step === "empty" || lab.advice === "empty"
      }),
      AllModesButton(h, text)
    ])
  ]
}

export const LabSide = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, text: Text) => {
  const mode = model.mode ?? "make"
  if (lab.finished) {
    return FinishedSide(h, model, text)
  }
  return mode === "make"
    ? MakeSide(h, model, lab, text)
    : mode === "order"
      ? OrderSide(h, model, text)
      : MatchSide(h, model, lab, text)
}
