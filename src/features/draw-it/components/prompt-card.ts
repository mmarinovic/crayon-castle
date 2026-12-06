import type { Html } from "@effect/ui/html"
import { DrawCardColors } from "../../../constants/draw-it.ts"
import type { DrawPrompt } from "../../../constants/draw-it.ts"

export const PromptArt = <M>(h: Html.H<M>, prompt: DrawPrompt, size: string) =>
  h.svg
    .key(`art-${prompt.id}`)
    .class(`${size} flex-none`)
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      prompt.art.map((shape, index) =>
        h.path.key(`shape-${index}`).attrs({
          d: shape.d,
          fill: shape.fill,
          stroke: DrawCardColors.ink,
          "stroke-width": "3.5",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        })
      )
    )

export const PromptCard = <M>(h: Html.H<M>, options: { readonly prompt: DrawPrompt; readonly ask: string }) =>
  h.div
    .key(`prompt-${options.prompt.id}`)
    .class(
      "flex items-center gap-3 p-2 pr-4 border-3 border-ink rounded-3xl bg-butter shadow-hard-3 motion-safe:animate-swirl tall:gap-2 tall:p-1.5"
    )
    .attr("role", "status")
    .children(
      h.span
        .class("grid place-items-center flex-none rounded-2xl border-3 border-ink bg-white p-1")
        .children(PromptArt(h, options.prompt, "size-20 tall:size-14")),
      h.p.class("m-0 font-display text-[1.35rem] leading-tight text-balance tall:text-[1.1rem]").children(options.ask)
    )

export const FramedDrawing = <M>(
  h: Html.H<M>,
  options: { readonly image: string; readonly prompt: DrawPrompt; readonly caption: string }
) =>
  h.div
    .key("framed")
    .class("absolute inset-0 grid place-items-center p-[6%] bg-bg/80 pointer-events-auto")
    .children(
      h.figure
        .class(
          "relative m-0 flex flex-col items-center gap-2 p-3 border-[10px] border-sun rounded-2xl bg-white shadow-hard-6 -rotate-1 max-w-full max-h-full motion-safe:animate-swirl"
        )
        .children(
          h.img
            .class("block w-full max-h-[70cqh] aspect-square object-contain rounded-lg border-3 border-ink")
            .attrs({ src: options.image, alt: options.caption }),
          h.figcaption
            .class("flex items-center gap-2 font-display text-[1.2rem]")
            .children(PromptArt(h, options.prompt, "size-8"), options.caption)
        )
    )
