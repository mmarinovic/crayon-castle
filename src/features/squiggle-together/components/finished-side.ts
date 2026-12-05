import { Icon } from "../../../components/icon.ts"
import { PadAction } from "../../../components/game-kit/pad-kit.ts"
import type { Text } from "../../../i18n/text.ts"
import { Game, SquiggleTogetherMessage } from "../squiggle-together-message.ts"
import type { H, SquiggleTogetherModel } from "../squiggle-together-message.ts"

export const FinishedSide = (h: H, model: SquiggleTogetherModel, text: Text, canSave: boolean, canPrint: boolean) => {
  const strings = text.strings.games[Game]
  return h.div
    .class("flex flex-col gap-3 tall:gap-2")
    .attr("role", "status")
    .children(
      h.div
        .class("flex items-center gap-3")
        .children(
          h.span
            .class(
              "grid place-items-center flex-none size-14 rounded-full border-3 border-ink bg-sun shadow-hard-3 motion-safe:animate-swirl tall:size-12"
            )
            .children(Icon(h, "sparkle", "size-7")),
          h.div
            .class("flex flex-col min-w-0")
            .children(
              h.h2
                .class("m-0 font-display text-[1.4rem] leading-tight tall:text-[1.15rem]")
                .children(strings.finishedTitle),
              h.p.class("m-0 text-muted text-[0.95rem] leading-snug").children(model.notice ?? strings.finishedBody)
            )
        ),
      h.div.class("grid grid-cols-2 gap-2.5").children(
        PadAction(h, {
          icon: model.mode === "solo" ? "squiggle" : "shuffle",
          label: model.mode === "solo" ? strings.another : strings.swap,
          message: SquiggleTogetherMessage.ClickedSwap(),
          wide: true,
          tone: "primary"
        }).class("col-span-2"),
        canPrint &&
          PadAction(h, {
            icon: "printer",
            label: text.strings.ui.printPicture,
            message: SquiggleTogetherMessage.ClickedPrint()
          }),
        canSave &&
          PadAction(h, {
            icon: "download",
            label: text.strings.ui.savePicture,
            message: SquiggleTogetherMessage.ClickedSaveDrawing()
          }),
        PadAction(h, { icon: "gamepad", label: strings.modes, message: SquiggleTogetherMessage.ClickedModes() }),
        PadAction(h, {
          icon: "check",
          label: text.strings.ui.done,
          message: SquiggleTogetherMessage.ClickedBack(),
          tone: "done"
        })
      )
    )
}
