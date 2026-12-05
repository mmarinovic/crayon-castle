import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import { InkPalettes } from "../../constants/ink-press.ts"
import { SunbeamLight, SunbeamStage } from "../../constants/sunbeam-split.ts"

const Venn = <M>(h: Html.H<M>, kind: "light" | "ink") => {
  const light = kind === "light"
  const colors = light
    ? [SunbeamLight[1], SunbeamLight[2], SunbeamLight[4]]
    : [InkPalettes.cyan, InkPalettes.magenta, InkPalettes.yellow]
  const spots = [
    { cx: 40, cy: 38 },
    { cx: 60, cy: 38 },
    { cx: 50, cy: 56 }
  ]
  return h.svg
    .class("block size-full")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.rect.attrs({
        x: "2",
        y: "2",
        width: "96",
        height: "96",
        rx: "22",
        fill: light ? SunbeamStage.velvet : InkPalettes.paper
      }),
      h.g.class("isolate").children(
        spots.map((spot, index) =>
          h.circle
            .key(`spot-${index}`)
            .class(light ? "mix-blend-screen" : "mix-blend-multiply")
            .attrs({ cx: String(spot.cx), cy: String(spot.cy), r: "22", fill: colors[index] ?? SunbeamStage.glass })
        )
      )
    )
}

export const LightAndInk = <M>(
  h: Html.H<M>,
  options: { readonly lightLabel: string; readonly inkLabel: string; readonly focus: "light" | "ink" }
) =>
  h.div.class("flex items-stretch justify-center gap-2.5").children(
    (["light", "ink"] as const).map((kind) =>
      h.figure
        .key(kind)
        .class(
          "m-0 flex flex-col items-center gap-1 w-[118px] p-1.5 border-3 border-ink rounded-2xl narrow:w-[104px]",
          kind === options.focus ? "bg-butter shadow-hard-3" : "bg-card opacity-85"
        )
        .children(
          h.div.class("size-[72px] narrow:size-16").children(Venn(h, kind)),
          h.figcaption
            .class("flex items-center gap-1 text-center text-[0.78rem] leading-tight")
            .children(
              Icon(h, kind === "light" ? "sunny" : "drop", "size-4 flex-none"),
              kind === "light" ? options.lightLabel : options.inkLabel
            )
        )
    )
  )
