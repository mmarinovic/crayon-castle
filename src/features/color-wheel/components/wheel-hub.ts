import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { PaintCorners } from "../../../constants/palette.ts"
import { complementOf, FriendRounds, mixedOf, wheelColor } from "../../../engine/color-wheel.ts"
import type { WheelColorId } from "../../../engine/color-wheel.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ColorWheelMessage } from "../color-wheel-message.ts"
import type { ColorWheelModel } from "../color-wheel-message.ts"
import { blobShape } from "./paint-tray.ts"

export const nameOf = (text: Text, id: WheelColorId): string => text.strings.games["color-wheel"].colors[id]

export const Bowl = (h: Html.H<ColorWheelMessage>, model: ColorWheelModel, text: Text) => {
  const strings = text.strings.games["color-wheel"]
  const mixed = mixedOf(model.bowl)
  return h.div
    .class(
      "relative grid place-items-center size-full rounded-full transition-colors duration-150 data-drop-over:bg-sun/60 cursor-pointer"
    )
    .attrs({ role: "button", "aria-label": mixed === null ? strings.bowlEmpty : strings.bowl })
    .attr("data-drop-id", mixed === null ? "bowl" : undefined)
    .on("click", ColorWheelMessage.TappedBowl())
    .children(
      mixed !== null
        ? h.button
            .key(`mix-${mixed}`)
            .class(
              "grid place-items-center size-[78%] p-0 bg-transparent border-0 touch-none cursor-grab",
              model.hint && "motion-safe:animate-bounce"
            )
            .attrs({
              type: "button",
              "aria-label": fill(strings.paint, { color: nameOf(text, mixed) }),
              "aria-pressed": String(model.selected === mixed)
            })
            .attr("data-drag-id", mixed)
            .on("click", ColorWheelMessage.PickedPaint({ item: mixed }))
            .children(
              h.span
                .class(
                  "relative block size-full border-3 border-ink shadow-hard-3 motion-safe:animate-swirl",
                  blobShape,
                  model.selected === mixed && "shadow-picked"
                )
                .style({ background: wheelColor(mixed, PaintCorners) })
                .children(
                  h.span.class("absolute top-[16%] left-[20%] w-[30%] h-[18%] rounded-full bg-white/55 -rotate-[25deg]")
                )
            )
        : model.bowl.length === 0
          ? h.span
              .key("empty")
              .class("flex flex-col items-center gap-0.5 text-muted pointer-events-none")
              .children(Icon(h, "pot", "size-[min(56px,40%)]"), h.span.class("sr-only").children(strings.bowlEmpty))
          : h.span
              .key(`one-${model.bowl[0]}`)
              .class("block size-[46%] border-3 border-ink rounded-full motion-safe:animate-swirl pointer-events-none")
              .style({ background: wheelColor(model.bowl[0] ?? "red", PaintCorners) })
    )
}

export const FriendHub = (h: Html.H<ColorWheelMessage>, model: ColorWheelModel) => {
  const asked = FriendRounds[model.friendRound] ?? FriendRounds.at(-1) ?? "red"
  const friend = complementOf(asked)
  return h.span
    .key(`friend-${model.friendRound}-${model.friendFound}`)
    .class("relative block size-[64%] motion-safe:animate-swirl")
    .children(
      h.span
        .class("absolute left-0 top-[12%] size-[66%] border-3 border-ink rounded-full")
        .style({ background: wheelColor(asked, PaintCorners) }),
      h.span
        .class(
          "absolute right-0 bottom-[12%] grid place-items-center size-[66%] border-3 border-ink rounded-full font-display text-[clamp(1rem,4cqmin,2rem)] text-ink",
          model.friendFound ? "" : "border-dashed bg-card"
        )
        .style(model.friendFound ? { background: wheelColor(friend, PaintCorners) } : {})
        .children(model.friendFound ? Icon(h, "heart", "size-[60%] text-white") : "?")
    )
}
