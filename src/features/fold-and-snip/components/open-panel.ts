import type { Html } from "@effect/ui/html"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { PadAction } from "../../../components/game-kit/pad-kit.ts"
import type { HostFeatures } from "../../../domain/host.ts"
import type { Text } from "../../../i18n/text.ts"
import { FoldAndSnipMessage } from "../fold-and-snip-message.ts"
import type { FoldAndSnipModel } from "../fold-and-snip-message.ts"
import { PaperSwatches } from "./fold-picker.ts"
import { sectionLabel } from "./snip-tools.ts"

export const OpenPanel = (
  h: Html.H<FoldAndSnipMessage>,
  model: FoldAndSnipModel,
  features: HostFeatures,
  text: Text
) => {
  const strings = text.strings.games["fold-and-snip"]
  return FinishCard(h, {
    look: "panel",
    title: strings.opened,
    detail: model.notice,
    extra: [
      h.span.class(sectionLabel, "tall:hidden").children(strings.paperColor),
      PaperSwatches(h, model.paper, text)
    ],
    actions: [
      h.div.class("grid grid-cols-1 gap-2 tall:grid-cols-2 tall:[&>:last-child:nth-child(even)]:col-span-2").children(
        PadAction(h, {
          icon: "plus",
          label: strings.newPaper,
          message: FoldAndSnipMessage.ClickedNewPaper(),
          tone: "primary",
          wide: true,
          glow: true
        }).class("mx-1.5 tall:col-span-2"),
        PadAction(h, {
          icon: model.saved ? "check" : "gallery",
          label: strings.toGallery,
          message: FoldAndSnipMessage.ClickedToGallery(),
          disabled: model.saved,
          wide: true
        }),
        features.canPrint &&
          PadAction(h, {
            icon: "printer",
            label: text.strings.ui.printPicture,
            message: FoldAndSnipMessage.ClickedPrint(),
            wide: true
          }),
        features.canSave &&
          PadAction(h, {
            icon: "download",
            label: text.strings.ui.savePicture,
            message: FoldAndSnipMessage.ClickedSaveFile(),
            wide: true
          }),
        PadAction(h, {
          icon: "scissors",
          label: strings.refold,
          message: FoldAndSnipMessage.ClickedRefold(),
          tone: "done",
          wide: true
        })
      )
    ]
  })
}
