import type { Html } from "@effect/ui/html"
import { TrayTab } from "../../../components/tray-toggle.ts"
import { ToggleGroup } from "@effect/ui-kit"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import {
  BrushSizes,
  Crayons,
  Finishes,
  FoldedInkCount,
  PaintCorners,
  Pigments,
  StickerSizes
} from "../../../constants/palette.ts"
import { dropCount, mixPaint } from "../../../engine/mix.ts"
import type { Drops } from "../../../engine/mix.ts"
import type { SizeOption } from "../../../constants/palette.ts"
import type { Ink, ToolSettings } from "../../../domain/coloring.ts"
import { Icon } from "../../../components/icon.ts"
import type { Sticker } from "../../../constants/stickers.ts"
import { isMyStickerId } from "../../../services/my-sticker-store.ts"
import { finishPreviewUrl } from "../finish-preview.ts"
import { ui } from "../../../styles/ui.ts"
import { StudioMessage } from "../studio-message.ts"
import type { StickerId } from "../../../domain/ids.ts"
import { White } from "../../../constants/basic-colors.ts"
import { BrandPink } from "../../../constants/brand.ts"

const swatch =
  "size-11 aspect-square max-w-full p-0 border-3 border-ink rounded-full transition-transform duration-120 data-pressed:z-1 data-pressed:scale-108 data-pressed:shadow-picked motion-reduce:transition-none"
const sheet = `grid justify-between gap-x-0 gap-y-3 p-1.5 tall:grid-flow-col tall:grid-cols-none tall:justify-start tall:gap-2.5 tall:p-2 tall:overflow-x-auto ${ui.hideScrollbar}`
const trayRow = `flex flex-wrap items-center gap-2.5 tall:flex-nowrap tall:overflow-x-auto tall:py-1 tall:px-1.5 ${ui.hideScrollbar}`
const trayLabel =
  "min-w-[7.5em] basis-full tall:basis-auto text-muted font-display text-[0.78rem] tracking-[0.08em] uppercase"

const Eraser: Ink = "eraser"

const nameOf = (names: { readonly [id: string]: string }, id: string): string => names[id] ?? id

const first = (value: ReadonlyArray<string>) => value[0]

const MagicButton = (h: Html.H<StudioMessage>, settings: ToolSettings, open: boolean, text: Text) =>
  settings.ink !== Eraser &&
  h.button
    .class(swatch, "grid place-items-center", open || settings.finish !== "plain" ? "bg-sun" : "bg-white")
    .attrs({
      type: "button",
      "aria-label": text.strings.ui.magic,
      "aria-expanded": String(open),
      title: text.strings.ui.magic
    })
    .on("click", StudioMessage.ToggledMagic())
    .children(Icon(h, "sparkle"))

export interface MixState {
  readonly open: boolean
  readonly drops: Drops
}

const MixButton = (h: Html.H<StudioMessage>, open: boolean, text: Text) =>
  h.button
    .class(swatch, "grid place-items-center", open ? "bg-sun" : "bg-white")
    .attrs({
      type: "button",
      "aria-label": text.strings.ui.mixPot,
      "aria-expanded": String(open),
      title: text.strings.ui.mixPot
    })
    .on("click", StudioMessage.ToggledMix())
    .children(Icon(h, "pot"))

const MixingPot = (h: Html.H<StudioMessage>, drops: Drops, text: Text) => {
  const color = mixPaint(drops, PaintCorners)
  const count = dropCount(drops)
  return h.div
    .class(trayRow, "pb-3 border-b-3 border-line")
    .attr("aria-label", text.strings.ui.mixPot)
    .children(
      h.span.class(trayLabel).children(text.strings.ui.mixPot),
      h.div
        .key(`pot-${count}`)
        .class(
          "grid place-items-center size-16 rounded-full border-3 border-ink shadow-hard-3 font-display text-lg motion-safe:animate-swirl"
        )
        .style({ background: color ?? White })
        .attrs({
          role: "img",
          "aria-label": count === 0 ? text.strings.ui.mixEmptyPot : plural(text, text.strings.ui.mixedColor, count)
        })
        .children(count === 0 && Icon(h, "pot")),
      Pigments.map((pigment) =>
        h.button
          .key(pigment.id)
          .class(swatch, "active:scale-90")
          .style({ background: pigment.color })
          .attrs({
            type: "button",
            "aria-label": fill(text.strings.ui.addPaint, { paint: text.strings.paints[pigment.id] }),
            title: text.strings.paints[pigment.id]
          })
          .on("click", StudioMessage.AddedDrop({ pigment: pigment.id }))
      ),
      h.button
        .class(swatch, "grid place-items-center bg-mint disabled:opacity-40")
        .attrs({ type: "button", "aria-label": text.strings.ui.mixUse, title: text.strings.ui.mixUse })
        .disabled(color === null)
        .on("click", StudioMessage.ClickedUseMix())
        .children(Icon(h, "check")),
      h.button
        .class(swatch, "grid place-items-center bg-white disabled:opacity-40")
        .attrs({ type: "button", "aria-label": text.strings.ui.mixEmpty, title: text.strings.ui.mixEmpty })
        .disabled(count === 0)
        .on("click", StudioMessage.ClickedEmptyMix())
        .children(Icon(h, "trash"))
    )
}

const PenPicker = (h: Html.H<StudioMessage>, erase: boolean, text: Text) =>
  h.div
    .class(trayRow)
    .attr("aria-label", text.strings.ui.penDraw)
    .children(
      h.span.class(trayLabel).children(text.strings.modes.pen.title),
      [
        { erase: false, icon: "pen", label: text.strings.ui.penDraw },
        { erase: true, icon: "eraser", label: text.strings.ui.penErase }
      ].map((option) =>
        h.button
          .key(option.label)
          .class(
            "flex items-center gap-2 min-h-12 px-3 border-3 border-ink rounded-2xl shadow-hard-3",
            option.erase === erase ? "bg-sun" : "bg-card"
          )
          .attrs({ type: "button", "aria-pressed": String(option.erase === erase) })
          .on("click", StudioMessage.PickedPenErase({ erase: option.erase }))
          .children(Icon(h, option.icon === "pen" ? "pen" : "eraser"), h.span(option.label))
      )
    )

const CrayonPicker = (
  h: Html.H<StudioMessage>,
  settings: ToolSettings,
  customColors: ReadonlyArray<Exclude<Ink, "eraser">>,
  magicOpen: boolean,
  mixOpen: boolean,
  text: Text
) => {
  const ink = settings.ink
  const inks: ReadonlyArray<Ink> = [...Crayons.map((crayon) => crayon.ink), ...customColors, Eraser]
  return ToggleGroup(h, {
    key: "crayons",
    props: {
      value: [ink],
      items: inks.map((value) => ({ value }))
    },
    onEmit: ({ value }) => {
      const picked = inks.find((candidate) => candidate === first(value))
      return picked ? StudioMessage.PickedCrayon({ ink: picked }) : undefined
    },
    view: (toggleGroup) =>
      toggleGroup
        .root(
          h.div
            .class(
              sheet,
              "grid-cols-[repeat(3,44px)] tall:grid-rows-[repeat(3,44px)] tall:auto-cols-[44px] compact:gap-2 tall:min-w-0 tall:flex-1 tall:folded:hidden"
            )
            .attr("aria-label", text.strings.ui.crayons)
        )
        .children(
          Crayons.map((crayon) =>
            toggleGroup
              .item({
                element: h.button.class(
                  swatch,
                  crayon.neon === true && "[&:not([data-pressed])]:shadow-[0_0_12px_2px_var(--glow)]"
                ),
                value: crayon.ink
              })
              .attr("aria-label", nameOf(text.strings.crayons, crayon.id))
              .style({ background: crayon.ink, "--glow": crayon.ink })
          ),
          customColors.map((color) =>
            toggleGroup
              .item({ element: h.button.class(swatch), value: color })
              .attr("aria-label", color)
              .style({ background: color })
          ),
          toggleGroup
            .item({
              element: h.button.class(
                swatch,
                "grid place-items-center bg-[repeating-linear-gradient(45deg,#fff_0_6px,#e4e8f5_6px_12px)]"
              ),
              value: Eraser
            })
            .attr("aria-label", text.strings.ui.eraser)
            .children(Icon(h, "eraser")),
          h.label
            .class(
              swatch,
              "grid place-items-center cursor-pointer bg-[conic-gradient(#e53935,#fdd835,#43a047,#1e88e5,#8e24aa,#e53935)]"
            )
            .attr("title", text.strings.ui.moreColors)
            .children(
              Icon(h, "plus", "flex-none size-[22px] p-0.5 rounded-full bg-white"),
              h.input
                .attrs({ type: "color", "aria-label": text.strings.ui.moreColors })
                .class("sr-only")
                .value(ink === Eraser ? BrandPink : ink)
                .on("change", ({ value }) => StudioMessage.PickedCustomColor({ color: value }))
            ),
          MixButton(h, mixOpen, text),
          MagicButton(h, settings, magicOpen, text)
        )
  })
}

const FinishPicker = (h: Html.H<StudioMessage>, settings: ToolSettings, text: Text) =>
  settings.ink !== Eraser &&
  ToggleGroup(h, {
    key: "finishes",
    props: { value: [settings.finish], items: Finishes.map((finish) => ({ value: finish })) },
    onEmit: ({ value }) => {
      const finish = Finishes.find((candidate) => candidate === first(value))
      return finish ? StudioMessage.PickedFinish({ finish }) : undefined
    },
    view: (toggleGroup) =>
      toggleGroup
        .root(h.div.class(trayRow, "pb-3 border-b-3 border-line").attr("aria-label", text.strings.ui.magic))
        .children(
          h.span.class(trayLabel).children(text.strings.ui.magic),
          Finishes.map((finish) =>
            toggleGroup
              .item({
                element: h.button.class(
                  "flex-none size-10 p-0 bg-size-[20px] border-3 border-ink rounded-xl data-pressed:shadow-picked"
                ),
                value: finish
              })
              .attr("aria-label", text.strings.finishes[finish])
              .style({
                background:
                  finish === "plain" || settings.ink === Eraser
                    ? settings.ink
                    : `url("${finishPreviewUrl(finish, settings.ink)}")`
              })
          )
        )
  })

const stickerName = (text: Text, id: StickerId): string =>
  isMyStickerId(id) ? text.strings.games["sticker-maker"].mySticker : nameOf(text.strings.stickerNames, id)

const StickerPicker = (h: Html.H<StudioMessage>, sticker: StickerId, stickers: ReadonlyArray<Sticker>, text: Text) =>
  ToggleGroup(h, {
    key: "stickers",
    props: { value: [sticker], items: stickers.map((item) => ({ value: item.id })) },
    onEmit: ({ value }) => {
      const picked = stickers.find((item) => item.id === first(value))
      return picked ? StudioMessage.PickedSticker({ sticker: picked.id }) : undefined
    },
    view: (toggleGroup) =>
      toggleGroup
        .root(
          h.div
            .class(
              sheet,
              "grid-cols-[repeat(2,64px)] tall:grid-rows-[repeat(2,64px)] tall:auto-cols-[64px] compact:grid-rows-[repeat(2,56px)] compact:auto-cols-[56px] tall:folded:grid-rows-[64px] compact:folded:grid-rows-[56px] tall:min-w-0 tall:flex-1"
            )
            .attr("aria-label", text.strings.ui.stickers)
        )
        .children(
          stickers.map((item) =>
            toggleGroup
              .item({
                element: h.button.class(
                  "aspect-square max-w-full p-1 border-3 border-ink rounded-2xl bg-card transition-transform duration-120 data-pressed:z-1 data-pressed:scale-108 data-pressed:shadow-picked motion-reduce:transition-none compact:w-14"
                ),
                value: item.id
              })
              .attr("aria-label", stickerName(text, item.id))
              .children(h.img.class("block w-full h-auto").attrs({ src: item.url, alt: "" }))
          )
        )
  })

const SizePicker = (
  h: Html.H<StudioMessage>,
  options: {
    readonly key: string
    readonly label: string
    readonly sizes: ReadonlyArray<SizeOption>
    readonly current: number
    readonly toMessage: (px: number) => StudioMessage
  },
  text: Text
) =>
  ToggleGroup(h, {
    key: options.key,
    props: { value: [String(options.current)], items: options.sizes.map((size) => ({ value: String(size.px) })) },
    onEmit: ({ value }) => {
      const picked = first(value)
      return picked ? options.toMessage(Number(picked)) : undefined
    },
    view: (toggleGroup) =>
      toggleGroup.root(h.div.class(trayRow).attr("aria-label", options.label)).children(
        h.span.class(trayLabel).children(options.label),
        options.sizes.map((size) =>
          toggleGroup
            .item({
              element: h.button.class(`grid place-items-center size-12 ${ui.tile} data-pressed:bg-sun`),
              value: String(size.px)
            })
            .attr("aria-label", nameOf(text.strings.sizes, size.id))
            .children(h.i.class("block rounded-full bg-ink").style({ width: `${size.dot}px`, height: `${size.dot}px` }))
        )
      )
  })

const foldedSwatch =
  "flex-1 min-w-0 max-w-11 aspect-square p-0 border-3 border-ink rounded-full transition-transform duration-120 data-pressed:z-1 data-pressed:scale-108 data-pressed:shadow-picked motion-reduce:transition-none"

const FoldedRow = (h: Html.H<StudioMessage>, ink: Ink, recentInks: ReadonlyArray<Ink>, text: Text) => {
  const inks = [ink, ...recentInks, ...Crayons.map((crayon) => crayon.ink)]
    .filter((value, index, all) => all.indexOf(value) === index)
    .slice(0, FoldedInkCount)
  return h.div
    .class("hidden tall:folded:flex flex-1 min-w-0 items-center justify-between gap-1.5 p-1")
    .attrs({ role: "group", "aria-label": text.strings.ui.crayons })
    .children(
      inks.map((value) => {
        const crayon = Crayons.find((candidate) => candidate.ink === value)
        return h.button
          .key(value)
          .class(
            foldedSwatch,
            value === Eraser &&
              "grid place-items-center bg-[repeating-linear-gradient(45deg,#fff_0_6px,#e4e8f5_6px_12px)]"
          )
          .attrs({
            type: "button",
            "aria-label":
              value === Eraser
                ? text.strings.ui.eraser
                : crayon === undefined
                  ? value
                  : nameOf(text.strings.crayons, crayon.id),
            "aria-pressed": String(value === ink),
            "data-pressed": value === ink ? "" : undefined
          })
          .style({ background: value === Eraser ? undefined : value })
          .on("click", StudioMessage.PickedCrayon({ ink: value }))
          .children(value === Eraser && Icon(h, "eraser"))
      })
    )
}

const extra = "contents tall:folded:hidden"
const folding = "contents tall:flex tall:flex-row-reverse tall:items-start tall:gap-1.5 tall:min-w-0"

export const Tray = (
  h: Html.H<StudioMessage>,
  settings: ToolSettings,
  customColors: ReadonlyArray<Exclude<Ink, "eraser">>,
  recentInks: ReadonlyArray<Ink>,
  magicOpen: boolean,
  mix: MixState,
  text: Text,
  stickers: ReadonlyArray<Sticker>
) =>
  h.aside
    .class(
      `[grid-area:tray] flex flex-col gap-3.5 w-[196px] min-h-0 p-3 overflow-y-auto ${ui.tray} tall:w-auto tall:gap-1.5 tall:p-1 tall:overflow-visible ${ui.hideScrollbar}`
    )
    .children(
      settings.mode === "brush" &&
        h.div.class(extra).children(
          SizePicker(
            h,
            {
              key: "brush-size",
              label: text.strings.ui.brush,
              sizes: BrushSizes,
              current: settings.brushSize,
              toMessage: (px) => StudioMessage.PickedBrushSize({ px })
            },
            text
          )
        ),
      settings.mode === "sticker" &&
        h.div.class(extra).children(
          SizePicker(
            h,
            {
              key: "sticker-size",
              label: text.strings.ui.size,
              sizes: StickerSizes,
              current: settings.stickerSize,
              toMessage: (px) => StudioMessage.PickedStickerSize({ px })
            },
            text
          )
        ),
      settings.mode === "pen" && PenPicker(h, settings.penErase, text),
      settings.mode !== "sticker" &&
        settings.mode !== "pen" &&
        magicOpen &&
        h.div.class(extra).children(FinishPicker(h, settings, text)),
      settings.mode !== "sticker" &&
        settings.mode !== "pen" &&
        mix.open &&
        h.div.class(extra).children(MixingPot(h, mix.drops, text)),
      settings.mode === "sticker" &&
        h.div.class(folding).children(TrayTab(h), StickerPicker(h, settings.sticker, stickers, text)),
      (settings.mode === "fill" || settings.mode === "brush") &&
        h.div
          .class(folding)
          .children(
            TrayTab(h),
            CrayonPicker(h, settings, customColors, magicOpen, mix.open, text),
            FoldedRow(h, settings.ink, recentInks, text)
          ),
      h.p
        .class("m-0 text-muted text-[0.9rem] leading-[1.4] tall:hidden")
        .children(text.strings.modes[settings.mode].hint)
    )
