import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { AppConfig } from "../../../config.ts"
import { roundStars, trialsDone } from "../../../engine/lantern-ripple.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { LanternRippleMessage } from "../lantern-ripple-message.ts"
import type { LanternRippleModel } from "../lantern-ripple-message.ts"

const config = AppConfig.lanternRipple

const TrialPips = (h: Html.H<LanternRippleMessage>, model: LanternRippleModel, text: Text) => {
  const done = trialsDone(model.phase, model.trial, config.trials)
  return h.div
    .class("flex items-center gap-1.5")
    .attrs({
      role: "img",
      "aria-label": plural(text, text.strings.games["lantern-ripple"].trials, config.trials - done)
    })
    .children(
      Array.from({ length: config.trials }, (_, index) =>
        h.span
          .key(`trial-${index}`)
          .class(
            "grid place-items-center size-8 border-3 border-ink rounded-full transition-colors duration-300 motion-reduce:transition-none compact:size-7",
            index < done ? "bg-sun" : index === done && model.phase !== "ready" ? "bg-butter" : "bg-snow"
          )
          .children(Icon(h, "lantern", "size-4.5 compact:size-4"))
      )
    )
}

export const LanternStatus = (h: Html.H<LanternRippleMessage>, model: LanternRippleModel, text: Text) =>
  h.div.class(ui.statusBar).children(
    LevelMeter(h, {
      look: "pips",
      level: model.roundLevel,
      max: config.levels.length,
      label: fill(text.strings.games["lantern-ripple"].level, { level: model.roundLevel })
    }),
    TrialPips(h, model, text)
  )

export const LanternReadyCard = (h: Html.H<LanternRippleMessage>, text: Text) =>
  h.div.class("absolute inset-0 z-10 grid place-items-center").children(
    h.div
      .class(
        `flex flex-col items-center gap-3 w-[min(380px,calc(100%-24px))] p-5 ${ui.popup} motion-safe:animate-swirl compact:p-4`
      )
      .children(
        h.button
          .class(
            ui.press,
            "grid place-items-center size-28 border-4 border-ink rounded-full bg-sun shadow-hard-5 motion-safe:animate-[bounce_1.4s_ease-in-out_infinite] compact:size-24"
          )
          .attrs({ type: "button", "aria-label": text.strings.games["lantern-ripple"].play })
          .on("click", LanternRippleMessage.ClickedPlay())
          .children(Icon(h, "play", "size-14 translate-x-1 compact:size-12")),
        h.p
          .class("m-0 font-display text-[1.6rem] leading-none compact:text-[1.35rem]")
          .children(text.strings.games["lantern-ripple"].play),
        h.p
          .class(
            "m-0 inline-flex items-center gap-2 px-3 py-1.5 border-2 border-ink rounded-full bg-butter text-[0.95rem] text-center text-balance compact:text-[0.85rem]"
          )
          .children(Icon(h, "lantern", "flex-none size-5"), text.strings.games["lantern-ripple"].intro)
      )
  )

export const LanternDoneCard = (h: Html.H<LanternRippleMessage>, model: LanternRippleModel, text: Text) => {
  const strings = text.strings.games["lantern-ripple"]
  const stars = roundStars(model.roundMistakes, config.starMistakes)
  return FinishCard(h, {
    look: "bottom",
    title: strings.won,
    actions: [
      h.div
        .key("stars")
        .class("basis-full flex flex-col items-center gap-2")
        .children(
          h.div
            .class("flex items-end gap-2")
            .attr("aria-hidden", "true")
            .children(
              [0, 1, 2].map((index) =>
                h.span
                  .key(`star-${index}`)
                  .class(
                    "grid place-items-center border-3 border-ink rounded-full shadow-hard-3 motion-safe:animate-swirl",
                    index === 1 ? "size-16 compact:size-14" : "size-12 compact:size-11",
                    index < stars ? "bg-sun" : "bg-snow"
                  )
                  .children(Icon(h, "lantern", index === 1 ? "size-9" : "size-7"))
              )
            ),
          model.rose &&
            h.span
              .class(
                "inline-flex items-center gap-1.5 px-3 py-1 border-3 border-ink rounded-full bg-mint font-display text-[1.15rem] motion-safe:animate-bounce"
              )
              .children(Icon(h, "steps", "size-5"), strings.levelUp)
        ),
      BigButton(h, {
        icon: "lantern",
        label: strings.next,
        message: LanternRippleMessage.ClickedNext(),
        tone: "primary"
      }),
      BigButton(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: LanternRippleMessage.ClickedBack(),
        tone: "done"
      })
    ]
  })
}
