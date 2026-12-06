import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { PadAction } from "../../../components/game-kit/pad-kit.ts"
import type { Text } from "../../../i18n/text.ts"
import { Game, SquiggleTogetherMessage } from "../squiggle-together-message.ts"
import type { H, SquiggleTogetherModel } from "../squiggle-together-message.ts"

export const FinishedSide = (h: H, model: SquiggleTogetherModel, text: Text, canSave: boolean, canPrint: boolean) => {
  const strings = text.strings.games[Game]
  return FinishCard(h, {
    look: "panel",
    title: strings.finishedTitle,
    detail: model.notice ?? strings.finishedBody,
    actions: [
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
    ]
  })
}
