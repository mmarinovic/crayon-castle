import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { FinishCard, FinishNote } from "../../../components/game-kit/finish-card.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { PaintDropsMessage } from "../paint-drops-message.ts"
import type { PaintDropsModel } from "../paint-drops-message.ts"
import { DropMark } from "./drop-art.ts"
import { SpeakButton } from "./drop-prompt.ts"

export const ReadyCard = (h: Html.H<PaintDropsMessage>, text: Text, speaker: boolean) => {
  const strings = text.strings.games["paint-drops"]
  return h.div.class("grid place-items-center size-full p-2").children(
    h.div
      .class(
        `flex flex-col items-center gap-4 w-[min(460px,100%)] p-6 ${ui.popup} motion-safe:animate-swirl narrow:p-5 narrow:gap-3`
      )
      .children(
        h.div
          .class("flex items-end gap-1.5")
          .attr("aria-hidden", "true")
          .children(
            DropMark(h, "red", "size-12 -rotate-12"),
            DropMark(h, "yellow", "size-16"),
            DropMark(h, "blue", "size-12 rotate-12")
          ),
        h.button
          .class(
            ui.press,
            "grid place-items-center size-28 border-4 border-ink rounded-full bg-sun shadow-hard-5 narrow:size-24"
          )
          .attrs({ type: "button", "aria-label": strings.play })
          .on("click", PaintDropsMessage.ClickedPlay())
          .children(Icon(h, "play", "size-14 translate-x-1 narrow:size-12")),
        h.div
          .class("flex items-center gap-2")
          .children(
            speaker && SpeakButton(h, strings.speakAgain),
            h.p.class("m-0 font-display text-[1.6rem] leading-none narrow:text-[1.35rem]").children(strings.play)
          ),
        h.p.class("m-0 text-center text-muted text-[1.02rem] text-balance").children(strings.intro),
        h.p
          .class(
            "m-0 inline-flex items-center gap-2 px-3 py-1.5 border-2 border-ink rounded-full bg-butter text-[0.92rem] text-center text-balance"
          )
          .children(Icon(h, "players", "flex-none size-5"), strings.together)
      )
  )
}

export const DoneCard = (h: Html.H<PaintDropsMessage>, model: PaintDropsModel, text: Text, speaker: boolean) => {
  const strings = text.strings.games["paint-drops"]
  const away = [strings.away1, strings.away2, strings.away3][model.away] ?? strings.away1
  return FinishCard(h, {
    look: "board",
    backdrop: "",
    title: strings.finished,
    aside: [speaker && SpeakButton(h, strings.speakAgain)],
    detail: plural(text, strings.praise, model.counted),
    levelUp: model.change === "up" ? strings.levelUp : null,
    art: model.jars.map((color, index) =>
      h.span
        .key(`done-jar-${index}`)
        .class(
          "block w-11 h-14 rounded-b-2xl rounded-t-md border-3 border-ink shadow-hard-2 motion-safe:animate-swirl narrow:w-9 narrow:h-11"
        )
        .style({ background: color, animationDelay: `${index * 90}ms` })
    ),
    extra: [
      FinishNote(h, { icon: "home", title: strings.awayTitle, text: away }),
      h.p
        .class(
          "m-0 inline-flex items-center gap-2 px-3 py-1.5 border-2 border-ink rounded-full bg-butter text-[0.9rem] text-center text-balance"
        )
        .children(Icon(h, "players", "flex-none size-5"), strings.together)
    ],
    actions: [
      BigButton(h, {
        icon: "play",
        label: strings.playAgain,
        message: PaintDropsMessage.ClickedPlayAgain(),
        tone: "primary"
      }),
      BigButton(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: PaintDropsMessage.ClickedBack(),
        tone: "done"
      })
    ]
  })
}
