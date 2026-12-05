import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { LightDarkScene, ShadePaintColors } from "../../../constants/light-and-dark.ts"

export const JarArt = <M>(h: Html.H<M>, color: string | null, extra = "") =>
  h.svg
    .class("block w-full h-auto overflow-visible", extra)
    .attrs({ viewBox: "0 0 100 120", "aria-hidden": "true" })
    .children(
      h.rect.attrs({ x: "10", y: "26", width: "80", height: "90", rx: "20", fill: Ink }),
      h.rect.attrs({
        x: "6",
        y: "22",
        width: "80",
        height: "90",
        rx: "20",
        fill: LightDarkScene.glass,
        stroke: Ink,
        "stroke-width": "5"
      }),
      color !== null && h.rect.attrs({ x: "11", y: "38", width: "70", height: "69", rx: "15", fill: color }),
      color === null &&
        h.rect.attrs({
          x: "11",
          y: "38",
          width: "70",
          height: "69",
          rx: "15",
          fill: "none",
          stroke: Ink,
          "stroke-opacity": "0.25",
          "stroke-width": "3",
          "stroke-dasharray": "7 7"
        }),
      h.rect.attrs({
        x: "18",
        y: "44",
        width: "9",
        height: "46",
        rx: "4.5",
        fill: LightDarkScene.glass,
        "fill-opacity": "0.5"
      }),
      h.rect.attrs({
        x: "18",
        y: "6",
        width: "56",
        height: "18",
        rx: "6",
        fill: LightDarkScene.shelf,
        stroke: Ink,
        "stroke-width": "5"
      }),
      h.path.attrs({
        d: "M28 12h36",
        stroke: Ink,
        "stroke-width": "3",
        "stroke-linecap": "round",
        "stroke-opacity": "0.35"
      })
    )

export const BottleArt = <M>(h: Html.H<M>, paint: "white" | "black") =>
  h.svg
    .class("block w-full h-auto")
    .attrs({ viewBox: "0 0 80 110", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: "M30 6h20v18c12 6 20 16 20 30v40a12 12 0 0 1-12 12H22a12 12 0 0 1-12-12V54c0-14 8-24 20-30z",
        fill: ShadePaintColors[paint],
        stroke: Ink,
        "stroke-width": "5",
        "stroke-linejoin": "round"
      }),
      h.rect.attrs({
        x: "26",
        y: "2",
        width: "28",
        height: "12",
        rx: "4",
        fill: LightDarkScene.shelf,
        stroke: Ink,
        "stroke-width": "4"
      }),
      h.path.attrs({
        d: "M40 52c6 8 10 13 10 19a10 10 0 0 1-20 0c0-6 4-11 10-19z",
        fill: paint === "white" ? Ink : LightDarkScene.glass,
        "fill-opacity": paint === "white" ? "0.15" : "0.9"
      }),
      h.rect.attrs({
        x: "17",
        y: "60",
        width: "7",
        height: "30",
        rx: "3.5",
        fill: LightDarkScene.glass,
        "fill-opacity": paint === "white" ? "0" : "0.25"
      })
    )

const SunMark = <M>(h: Html.H<M>) =>
  h.svg
    .class("block size-full")
    .attrs({ viewBox: "0 0 48 48", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: "M24 3v6 M24 39v6 M3 24h6 M39 24h6 M9 9l4 4 M35 35l4 4 M9 39l4-4 M35 13l4-4",
        stroke: Ink,
        "stroke-width": "4",
        "stroke-linecap": "round"
      }),
      h.circle.attrs({ cx: "24", cy: "24", r: "10", fill: LightDarkScene.sun, stroke: Ink, "stroke-width": "4" })
    )

const MoonMark = <M>(h: Html.H<M>) =>
  h.svg
    .class("block size-full")
    .attrs({ viewBox: "0 0 48 48", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: "M30 6a18 18 0 1 0 12 28A15 15 0 0 1 30 6z",
        fill: LightDarkScene.dark,
        stroke: Ink,
        "stroke-width": "4",
        "stroke-linejoin": "round"
      }),
      h.path.attrs({ d: "M14 14l1.5 3 3 1.5-3 1.5L14 23l-1.5-3-3-1.5 3-1.5z", fill: LightDarkScene.sun })
    )

export const Shelf = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly label: string; readonly light: string; readonly dark: string; readonly children: C }
) =>
  h.div
    .class("flex flex-col w-full max-w-[860px]")
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      h.div
        .class("hidden narrow:flex items-center justify-between px-1 pb-1 font-display text-[0.95rem] text-muted")
        .attr("aria-hidden", "true")
        .children(
          h.span
            .class("flex items-center gap-1.5")
            .children(h.span.class("size-7").children(SunMark(h)), options.light),
          h.span.class("flex items-center gap-1.5").children(options.dark, h.span.class("size-7").children(MoonMark(h)))
        ),
      h.div
        .class("flex items-end gap-2 px-2 narrow:gap-1 narrow:px-0")
        .children(
          h.span
            .class("flex-none size-11 mb-1 narrow:hidden")
            .attrs({ role: "img", "aria-label": options.light, title: options.light })
            .children(SunMark(h)),
          h.div.class("flex-1 flex items-end justify-center gap-2 min-w-0 narrow:gap-1").children(options.children),
          h.span
            .class("flex-none size-11 mb-1 narrow:hidden")
            .attrs({ role: "img", "aria-label": options.dark, title: options.dark })
            .children(MoonMark(h))
        ),
      h.div.class("h-4 border-3 border-ink rounded-full shadow-hard-3").style({
        background: `linear-gradient(90deg, ${LightDarkScene.light}, ${LightDarkScene.shelf} 30%, ${LightDarkScene.shelf} 70%, ${LightDarkScene.dark})`
      })
    )
