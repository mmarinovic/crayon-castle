import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { PaperSize, Sheet } from "../../../engine/coloring-book.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { button } from "../../../styles/ui.ts"
import { ColoringBookMessage } from "../coloring-book-message.ts"
import { SheetView } from "./sheet-view.ts"
import { clamp } from "../../../engine/geometry.ts"

export interface BookPrintOptions {
  readonly sheets: ReadonlyArray<Sheet>
  readonly index: number
  readonly paper: PaperSize
  readonly canPrint: boolean
  readonly canSave: boolean
  readonly busy: boolean
  readonly notice: string | null
}

const FlipButton = (h: Html.H<ColoringBookMessage>, message: ColoringBookMessage, label: string, disabled: boolean) =>
  h.button
    .class(
      button("plain", "gap-0"),
      "grid place-items-center size-16 p-0 rounded-full disabled:opacity-30 compact:size-14"
    )
    .attrs({ type: "button", "aria-label": label, title: label })
    .disabled(disabled)
    .on("click", message)

export const BookPrint = (h: Html.H<ColoringBookMessage>, options: BookPrintOptions, text: Text) => {
  const strings = text.strings.games["coloring-book"]
  const total = options.sheets.length
  const index = clamp(total - 1, 0, options.index)
  const sheet = options.sheets[index]
  const label = sheet?.kind === "cover" ? strings.sheetCover : sheet?.kind === "belongs" ? strings.sheetBelongs : null
  const buttons = 1 + (options.canPrint ? 1 : 0) + (options.canSave ? 1 : 0)
  const columns = buttons === 3 ? "compact:grid-cols-3" : buttons === 2 ? "compact:grid-cols-2" : "compact:grid-cols-1"
  return [
    h.div
      .key("stage")
      .class("flex-1 min-h-0 flex items-center justify-center gap-4 compact:gap-1.5")
      .children(
        FlipButton(h, ColoringBookMessage.ClickedPreviousSheet(), strings.previousSheet, index === 0)
          .class("compact:hidden")
          .children(Icon(h, "back", "flex-none size-8")),
        h.div
          .class("relative h-full min-w-0 max-w-[calc(100%-9rem)] compact:max-w-full flex items-center")
          .style({ aspectRatio: `${options.paper.width} / ${options.paper.height}` })
          .children(
            sheet &&
              h.div
                .key(sheet.key)
                .class("w-full motion-safe:animate-[swirl_0.35s_ease-out]")
                .children(SheetView(h, sheet, options.paper, "border-3 border-ink rounded-md shadow-hard-6"))
          ),
        FlipButton(h, ColoringBookMessage.ClickedNextSheet(), strings.nextSheet, index >= total - 1)
          .class("compact:hidden")
          .children(Icon(h, "back", "flex-none size-8 rotate-180"))
      ),
    h.div
      .key("where")
      .class("flex items-center justify-center gap-3 compact:justify-between")
      .children(
        h.div
          .class("hidden compact:block")
          .children(
            FlipButton(h, ColoringBookMessage.ClickedPreviousSheet(), strings.previousSheet, index === 0).children(
              Icon(h, "back", "flex-none size-8")
            )
          ),
        h.p
          .class("m-0 text-center font-display text-[1.15rem] compact:text-[1rem]")
          .attr("role", "status")
          .children(
            fill(strings.sheetOf, { current: index + 1, total }),
            label !== null && h.span.class("text-muted").children(` · ${label}`)
          ),
        h.div
          .class("hidden compact:block")
          .children(
            FlipButton(h, ColoringBookMessage.ClickedNextSheet(), strings.nextSheet, index >= total - 1).children(
              Icon(h, "back", "flex-none size-8 rotate-180")
            )
          )
      ),
    h.div
      .key("tray")
      .class(
        "flex flex-wrap items-stretch justify-center gap-3 p-3 border-3 border-ink rounded-4xl bg-butter shadow-hard compact:grid compact:gap-2 compact:p-2",
        columns
      )
      .children(
        options.canPrint &&
          h.button
            .class(
              button("primary", "gap-2"),
              "min-h-14 px-5 text-[1.1rem] compact:flex-col compact:justify-center compact:gap-1 compact:px-1.5 compact:text-[0.85rem] compact:leading-tight compact:text-center"
            )
            .attr("type", "button")
            .on("click", ColoringBookMessage.ClickedPrint())
            .children(Icon(h, "printer"), strings.printBook),
        options.canSave &&
          h.button
            .class(
              button("plain", "gap-2"),
              "min-h-14 px-4 text-[1.05rem] disabled:opacity-50 compact:flex-col compact:justify-center compact:gap-1 compact:px-1.5 compact:text-[0.85rem] compact:leading-tight compact:text-center"
            )
            .attr("type", "button")
            .disabled(options.busy)
            .on("click", ColoringBookMessage.ClickedSaveImages())
            .children(
              Icon(h, options.busy ? "sparkle" : "download"),
              options.busy ? strings.savingImages : strings.saveImages
            ),
        h.button
          .class(
            button("done", "gap-2"),
            "min-h-14 px-5 text-[1.1rem] compact:flex-col compact:justify-center compact:gap-1 compact:px-1.5 compact:text-[0.85rem] compact:leading-tight compact:text-center"
          )
          .attr("type", "button")
          .on("click", ColoringBookMessage.ClickedFinish())
          .children(Icon(h, "check"), strings.finish),
        (options.notice !== null || !options.canPrint) &&
          h.p
            .class("basis-full m-0 text-center text-muted text-[0.95rem] compact:col-span-full")
            .attr("role", "status")
            .children(options.notice ?? strings.printHint)
      )
  ]
}
