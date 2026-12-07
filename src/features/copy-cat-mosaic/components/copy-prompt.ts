import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { CopyCatMosaicMessage } from "../copy-cat-mosaic-message.ts"
import type { CopyCatMosaicModel } from "../copy-cat-mosaic-message.ts"

const Game = "copy-cat-mosaic" as const
const config = AppConfig.copyCatMosaic

export const promptOf = (model: CopyCatMosaicModel, text: Text): string => {
  const strings = text.strings.games[Game]
  switch (model.phase) {
    case "ready":
      return strings.intro
    case "design":
      return strings.sayTogether
    case "look":
      return strings.sayLook
    case "done":
      return doneTitle(model, text)
    case "playing":
      if (model.wobble.length > 0) {
        return strings.sayWobbly
      }
      if (model.together) {
        return strings.sayCopyTogether
      }
      return model.twist === "mirror"
        ? strings.sayMirror
        : model.twist === "turn"
          ? strings.sayTurn
          : model.twist === "memory"
            ? strings.sayMemory
            : strings.sayCopy
  }
}

export const wonText = (model: CopyCatMosaicModel, text: Text): string => {
  const strings = text.strings.games[Game]
  const count = model.size * model.size
  return model.twist === "mirror"
    ? fill(strings.wonMirror, { count })
    : model.twist === "turn"
      ? fill(strings.wonTurn, { count })
      : model.twist === "memory"
        ? fill(strings.wonMemory, { count })
        : plural(text, strings.won, count)
}

export const doneTitle = (model: CopyCatMosaicModel, text: Text): string =>
  !model.together && model.rounds > 0 && model.rounds % config.roundsPerSession === 0
    ? fill(text.strings.games[Game].sessionDone, { count: config.roundsPerSession })
    : wonText(model, text)

const RoundDots = (h: Html.H<CopyCatMosaicMessage>, model: CopyCatMosaicModel, text: Text) => {
  const done = model.rounds % config.roundsPerSession
  const shownDone = model.phase === "done" && done === 0 && model.rounds > 0 ? config.roundsPerSession : done
  return h.div
    .class("flex-none flex items-center gap-1", model.phase !== "done" && "compact:hidden")
    .attrs({
      role: "img",
      "aria-label": fill(text.strings.games[Game].round, {
        done: Math.min(config.roundsPerSession, shownDone + (model.phase === "done" ? 0 : 1)),
        total: config.roundsPerSession
      })
    })
    .children(
      Array.from({ length: config.roundsPerSession }, (_, index) =>
        h.span
          .key(`dot-${index}`)
          .class(
            "size-4 rounded-full border-2 border-ink",
            index < shownDone ? "bg-mint" : index === shownDone ? "bg-sun" : "bg-card"
          )
      )
    )
}

const SpeakButton = (h: Html.H<CopyCatMosaicMessage>, label: string) =>
  h.button
    .class(
      ui.press,
      "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-sky text-white shadow-hard-2 compact:size-11"
    )
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", CopyCatMosaicMessage.ClickedSpeak())
    .children(Icon(h, "speechBubble", "size-6"))

const WonSparkle = (h: Html.H<CopyCatMosaicMessage>) =>
  h.span
    .key("won")
    .class("flex-1 flex justify-center")
    .attr("aria-hidden", "true")
    .children(
      h.span
        .class(
          "grid place-items-center size-11 border-3 border-ink rounded-full bg-sun shadow-hard-2 motion-safe:animate-swirl compact:size-9"
        )
        .children(Icon(h, "sparkle", "size-7 compact:size-6"))
    )

export const CopyPromptBar = (h: Html.H<CopyCatMosaicMessage>, model: CopyCatMosaicModel, text: Text, speak: boolean) =>
  h.div
    .class(`flex items-center gap-2.5 min-h-14 px-2 py-1.5 ${ui.strip} compact:min-h-12 compact:gap-2 compact:py-1`)
    .children(
      speak && SpeakButton(h, text.strings.games[Game].speak),
      model.phase === "done"
        ? WonSparkle(h)
        : h.p
            .key(`${model.phase}-${model.wobbles}`)
            .class(
              "m-0 flex-1 min-w-0 font-display text-[1.15rem] leading-tight text-balance motion-safe:animate-swirl compact:text-[0.95rem]",
              !speak && "pl-2"
            )
            .attr("role", "status")
            .children(promptOf(model, text)),
      !model.together && model.phase !== "ready" && RoundDots(h, model, text)
    )
