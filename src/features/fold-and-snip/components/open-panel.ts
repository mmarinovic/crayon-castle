import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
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
  return [
    h.div
      .class("flex items-center gap-3")
      .attr("role", "status")
      .children(
        h.span
          .class(
            "grid place-items-center flex-none size-14 rounded-full border-3 border-ink bg-sun shadow-hard-3 motion-safe:animate-swirl tall:size-12"
          )
          .children(Icon(h, "sparkle", "size-7")),
        h.div
          .class("flex flex-col min-w-0")
          .children(
            h.h2.class("m-0 font-display text-[1.5rem] leading-tight tall:text-[1.2rem]").children(strings.opened),
            model.notice !== null && h.p.class("m-0 text-muted text-[0.95rem]").children(model.notice)
          )
      ),
    h.span.class(sectionLabel, "tall:hidden").children(strings.paperColor),
    PaperSwatches(h, model.paper, text),
    h.div.class("grid grid-cols-1 gap-2.5 mt-auto tall:mt-0 tall:grid-cols-2 tall:gap-2").children(
      PadAction(h, {
        icon: model.saved ? "check" : "gallery",
        label: strings.toGallery,
        message: FoldAndSnipMessage.ClickedToGallery(),
        tone: "primary",
        disabled: model.saved
      }),
      features.canPrint &&
        PadAction(h, {
          icon: "printer",
          label: text.strings.ui.printPicture,
          message: FoldAndSnipMessage.ClickedPrint()
        }),
      features.canSave &&
        PadAction(h, {
          icon: "download",
          label: text.strings.ui.savePicture,
          message: FoldAndSnipMessage.ClickedSaveFile()
        }),
      PadAction(h, {
        icon: "scissors",
        label: strings.refold,
        message: FoldAndSnipMessage.ClickedRefold(),
        tone: "done"
      }),
      PadAction(h, {
        icon: "plus",
        label: strings.newPaper,
        message: FoldAndSnipMessage.ClickedNewPaper()
      })
    )
  ]
}
