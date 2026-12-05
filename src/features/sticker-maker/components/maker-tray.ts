import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { BrushSizes } from "../../../constants/palette.ts"
import { StickerMakerCrayons } from "../../../constants/sticker-maker.ts"
import { Stickers } from "../../../constants/stickers.ts"
import type { Ink } from "../../../domain/coloring.ts"
import type { Text } from "../../../i18n/text.ts"
import { button, ui } from "../../../styles/ui.ts"
import { StickerMakerMessage } from "../sticker-maker-message.ts"
import type { PadTool } from "../sticker-maker-message.ts"

export interface MakerTrayOptions {
  readonly tool: PadTool
  readonly ink: Ink
  readonly brushSize: number
  readonly part: string
  readonly blank: boolean
  readonly canUndo: boolean
  readonly busy: boolean
}

const Eraser: Ink = "eraser"

const nameOf = (names: { readonly [id: string]: string }, id: string): string => names[id] ?? id

const pop =
  "transition-transform duration-120 active:scale-90 aria-pressed:z-1 aria-pressed:scale-108 aria-pressed:shadow-picked motion-reduce:transition-none"

const scroller = `grid grid-cols-5 gap-2 p-1 tall:grid-cols-none tall:grid-flow-col tall:grid-rows-2 tall:auto-cols-max tall:overflow-x-auto tall:py-1.5 ${ui.hideScrollbar}`

const ToolButton = (h: Html.H<StickerMakerMessage>, tool: PadTool, current: PadTool, icon: IconName, label: string) =>
  h.button
    .class(
      button("plain", "gap-2"),
      "flex-1 justify-center min-h-12 tall:min-h-14 text-[1.05rem]",
      tool === current && "bg-sun"
    )
    .attrs({ type: "button", "aria-pressed": String(tool === current), "aria-label": label })
    .on("click", StickerMakerMessage.PickedTool({ tool }))
    .children(Icon(h, icon), h.span.class("compact:hidden").children(label))

const SizeButtons = (h: Html.H<StickerMakerMessage>, current: number, text: Text) =>
  h.div
    .class("flex gap-2")
    .attr("aria-label", text.strings.ui.size)
    .children(
      BrushSizes.map((size) =>
        h.button
          .key(size.id)
          .class(
            `grid place-items-center size-12 tall:size-14 flex-none ${ui.tile}`,
            pop,
            size.px === current && "bg-sun"
          )
          .attrs({
            type: "button",
            "aria-pressed": String(size.px === current),
            "aria-label": nameOf(text.strings.sizes, size.id)
          })
          .on("click", StickerMakerMessage.PickedBrushSize({ px: size.px }))
          .children(h.i.class("block rounded-full bg-ink").style({ width: `${size.dot}px`, height: `${size.dot}px` }))
      )
    )

const Swatches = (h: Html.H<StickerMakerMessage>, ink: Ink, text: Text) =>
  h.div
    .class(scroller)
    .attr("aria-label", text.strings.ui.crayons)
    .children(
      StickerMakerCrayons.map((crayon) =>
        h.button
          .key(crayon.id)
          .class("flex-none size-12 tall:size-14 border-3 border-ink rounded-full", pop)
          .style({ background: crayon.ink })
          .attrs({
            type: "button",
            "aria-pressed": String(crayon.ink === ink),
            "aria-label": nameOf(text.strings.crayons, crayon.id)
          })
          .on("click", StickerMakerMessage.PickedInk({ ink: crayon.ink }))
      ),
      h.button
        .key("eraser")
        .class("grid place-items-center flex-none size-12 tall:size-14 border-3 border-ink rounded-full bg-white", pop)
        .attrs({ type: "button", "aria-pressed": String(ink === Eraser), "aria-label": text.strings.ui.eraser })
        .on("click", StickerMakerMessage.PickedInk({ ink: Eraser }))
        .children(Icon(h, "eraser"))
    )

const Parts = (h: Html.H<StickerMakerMessage>, part: string, text: Text) =>
  h.div
    .class(scroller)
    .attr("aria-label", text.strings.games["sticker-maker"].parts)
    .children(
      Stickers.map((sticker) =>
        h.button
          .key(sticker.id)
          .class(
            "flex-none size-14 tall:size-16 p-1 border-3 border-ink rounded-2xl bg-card",
            pop,
            sticker.id === part && "bg-sun"
          )
          .attrs({
            type: "button",
            "aria-pressed": String(sticker.id === part),
            "aria-label": nameOf(text.strings.stickerNames, sticker.id)
          })
          .on("click", StickerMakerMessage.PickedPart({ part: sticker.id }))
          .children(h.img.class("block size-full").attrs({ src: sticker.url, alt: "" }))
      )
    )

export const MakerTray = (h: Html.H<StickerMakerMessage>, options: MakerTrayOptions, text: Text) => {
  const strings = text.strings.games["sticker-maker"]
  return h.aside
    .class(
      `flex flex-col gap-3 w-[300px] min-h-0 p-3 overflow-y-auto ${ui.tray} tall:w-auto tall:gap-2 tall:p-2 tall:overflow-visible`,
      ui.hideScrollbar
    )
    .children(
      h.div
        .class("flex flex-wrap gap-2 tall:flex-nowrap")
        .children(
          h.div
            .class("flex gap-2 basis-full tall:basis-auto tall:flex-1")
            .children(
              ToolButton(h, "draw", options.tool, "brush", strings.draw),
              ToolButton(h, "parts", options.tool, "sticker", strings.parts)
            ),
          options.tool === "draw" && SizeButtons(h, options.brushSize, text)
        ),
      options.tool === "draw" ? Swatches(h, options.ink, text) : Parts(h, options.part, text),
      h.div.class("flex flex-wrap gap-2 mt-auto tall:flex-nowrap").children(
        h.button
          .class(button("plain"), "justify-center size-12 tall:size-14 p-0 disabled:opacity-40")
          .attrs({ type: "button", "aria-label": text.strings.ui.undo, title: text.strings.ui.undo })
          .disabled(!options.canUndo)
          .on("click", StickerMakerMessage.ClickedUndo())
          .children(Icon(h, "undo")),
        h.button
          .class(button("plain"), "justify-center size-12 tall:size-14 p-0 disabled:opacity-40")
          .attrs({ type: "button", "aria-label": text.strings.ui.startOver, title: text.strings.ui.startOver })
          .disabled(options.blank)
          .on("click", StickerMakerMessage.ClickedClear())
          .children(Icon(h, "trash")),
        h.button
          .class(
            button("done", "gap-2"),
            "grow justify-center min-h-14 font-display text-[1.2rem] leading-tight whitespace-nowrap disabled:opacity-60 tall:min-w-0 tall:px-2.5 tall:gap-1.5 tall:text-[clamp(0.95rem,4.4vw,1.2rem)]",
            !options.blank && !options.busy && "outline-4 outline-offset-3 outline-sun"
          )
          .attr("type", "button")
          .disabled(options.busy)
          .on("click", StickerMakerMessage.ClickedMake())
          .children(Icon(h, "sparkle"), strings.makeSticker)
      )
    )
}
