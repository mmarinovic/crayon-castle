import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { isTangram, placedCount } from "../../../engine/shape-mosaic.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { ShapeMosaicMessage } from "../shape-mosaic-message.ts"
import type { ShapeMosaicModel } from "../shape-mosaic-message.ts"
import { dealtLevel, designName, isFree, slotsFor } from "./mosaic-board.ts"

const Game = "shape-mosaic" as const

export const promptOf = (model: ShapeMosaicModel, text: Text): string => {
  const strings = text.strings.games[Game]
  if (model.phase === "free") {
    return strings.sayFree
  }
  if (model.phase === "ready") {
    return strings.intro
  }
  const design = designName(text, model.design)
  if (model.phase === "done") {
    return plural(text, strings.won, placedCount(model.pieces), { design })
  }
  const level = dealtLevel(model)
  const slots = slotsFor(model.design)
  if (isTangram(slots[0]?.shape ?? "triangle")) {
    return fill(strings.sayTangram, { design })
  }
  if (level.lines === "none") {
    return fill(strings.saySilhouette, { design, count: slots.length })
  }
  return fill(level.preturned ? strings.sayMatch : strings.sayTurn, { design })
}

export const spokenPrompt = (model: ShapeMosaicModel, text: Text): string =>
  model.nudge !== null && model.phase === "playing" ? text.strings.games[Game].turnMe : promptOf(model, text)

const SpeakButton = (h: Html.H<ShapeMosaicMessage>, label: string) =>
  h.button
    .class(ui.press, "grid place-items-center flex-none size-9 border-2 border-ink rounded-full bg-sky text-white")
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", ShapeMosaicMessage.ClickedSpeak())
    .children(Icon(h, "speechBubble", "size-5"))

export const MosaicPromptBar = (h: Html.H<ShapeMosaicMessage>, model: ShapeMosaicModel, text: Text, speak: boolean) => {
  const strings = text.strings.games[Game]
  const slots = isFree(model) ? [] : slotsFor(model.design)
  const level = dealtLevel(model)
  const used = placedCount(model.pieces)
  const counter =
    model.phase === "playing"
      ? level.tray === "bins"
        ? `${plural(text, strings.used, used)} · ${fill(strings.goal, { count: slots.length })}`
        : fill(strings.progress, { count: used, total: slots.length })
      : null
  const nudged = model.nudge !== null && model.phase === "playing"
  return h.div
    .class(
      "flex items-center self-center gap-2 w-fit max-w-full min-h-11 pl-1.5 py-1 border-3 border-ink rounded-full bg-card shadow-hard-2 compact:min-h-10 compact:py-0.5",
      model.phase === "done" ? "pr-1.5" : "pr-4"
    )
    .children(
      speak && SpeakButton(h, strings.speak),
      model.phase === "done"
        ? h.span
            .key("won")
            .class(
              "grid place-items-center flex-none size-9 border-2 border-ink rounded-full bg-sun motion-safe:animate-swirl"
            )
            .attr("aria-hidden", "true")
            .children(Icon(h, "sparkle", "size-6"))
        : h.p
            .key(nudged ? "nudge" : model.phase)
            .class(
              "m-0 flex-1 min-w-0 font-display text-[1.15rem] leading-tight text-balance motion-safe:animate-swirl compact:text-[0.95rem]",
              !speak && "pl-2"
            )
            .attr("role", "status")
            .children(nudged ? strings.turnMe : promptOf(model, text)),
      counter !== null &&
        h.span
          .class(
            "flex-none px-2.5 py-1 border-2 border-ink rounded-full bg-butter text-[0.88rem] leading-none whitespace-nowrap compact:text-[0.78rem] compact:px-2"
          )
          .children(counter)
    )
}
