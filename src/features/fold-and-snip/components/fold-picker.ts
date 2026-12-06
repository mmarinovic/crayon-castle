import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { FoldExamples, PaperColors } from "../../../constants/fold-and-snip.ts"
import { copyMatrices, Folds, foldSpec, squareBox } from "../../../engine/fold-and-snip.ts"
import type { Fold } from "../../../engine/fold-and-snip.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { FoldAndSnipMessage } from "../fold-and-snip-message.ts"
import { PaperSheet } from "./paper-sheet.ts"
import type { PaperColor } from "../../../constants/fold-and-snip.ts"

const config = AppConfig.foldAndSnip

const paperName = (id: PaperColor["id"], text: Text): string =>
  id === "white" ? text.strings.games["fold-and-snip"].whitePaper : text.strings.crayons[id]

export const PaperSwatches = (h: Html.H<FoldAndSnipMessage>, current: string, text: Text, wrap = false) =>
  h.div
    .class(
      wrap
        ? "flex flex-wrap justify-center gap-2.5 max-w-full p-1"
        : `flex flex-wrap gap-2.5 max-w-full tall:flex-nowrap tall:overflow-x-auto tall:p-1 ${ui.hideScrollbar}`
    )
    .attrs({ role: "group", "aria-label": text.strings.games["fold-and-snip"].paperColor })
    .children(
      PaperColors.map((color) => {
        const pressed = color.paper === current
        const label = paperName(color.id, text)
        return h.button
          .key(color.id)
          .class(
            "relative flex-none size-12 border-3 border-ink rounded-lg shadow-hard-2 overflow-hidden transition-transform duration-120 active:scale-90 motion-reduce:transition-none",
            pressed && "scale-110 shadow-picked"
          )
          .attrs({ type: "button", "aria-pressed": String(pressed), "aria-label": label, title: label })
          .style({ background: color.paper })
          .on("click", FoldAndSnipMessage.PickedPaper({ paper: color.paper }))
          .children(
            h.span.class(
              "absolute right-0 top-0 size-4 bg-ink/20 [clip-path:polygon(0_0,100%_100%,0_100%)] border-l-2 border-b-2 border-ink/40"
            )
          )
      })
    )

const FoldCard = (h: Html.H<FoldAndSnipMessage>, fold: Fold, paper: string, text: Text) => {
  const spec = foldSpec(fold)
  const name = text.strings.games["fold-and-snip"][fold]
  return h.button
    .key(fold)
    .class(ui.card, "bg-card items-stretch focus-visible:outline-4 focus-visible:outline-sky")
    .attrs({ type: "button", "aria-label": name })
    .on("click", FoldAndSnipMessage.PickedFold({ fold }))
    .children(
      h.span.class("relative block aspect-square overflow-hidden rounded-xl border-3 border-ink").children(
        PaperSheet(h, {
          id: `fs-preview-${fold}`,
          spec,
          cuts: FoldExamples[fold],
          paper,
          frames: copyMatrices(spec).map((matrix) => ({ matrix, visible: true, back: false, lift: 0, step: 0 })),
          box: squareBox(spec.sheet, config.sheetPadding * 2),
          folded: false,
          creases: true,
          label: name
        })
      ),
      h.span.class(ui.cardName, "text-center").children(name)
    )
}

export const FoldPicker = (h: Html.H<FoldAndSnipMessage>, paper: string, text: Text) =>
  h.div
    .class("grid grid-cols-4 gap-5 narrow:grid-cols-2 narrow:gap-3.5")
    .children(Folds.map((fold) => FoldCard(h, fold, paper, text)))
