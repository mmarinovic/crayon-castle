import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { HuntPaint, HuntShape } from "../../../constants/color-hunt.ts"
import { MarketDecor, MarketShapes, marketHex, marketParents } from "../../../constants/color-market.ts"
import { ShadePaintColors } from "../../../constants/light-and-dark.ts"
import { mixOklab } from "../../../engine/oklab.ts"
import { ShapeArt } from "../../../components/game-kit/hunt-shapes.ts"

const paintOf = (color: string): HuntPaint => {
  const hex = marketHex(color)
  return {
    fill: hex,
    shade: mixOklab(hex, ShadePaintColors.black, 0.32),
    shine: mixOklab(hex, ShadePaintColors.white, 0.6)
  }
}

const shapeOf = (shape: string): HuntShape => MarketShapes.find((known) => known === shape) ?? "ball"

export const ItemArt = <M>(h: Html.H<M>, shape: string, color: string, extra = "") =>
  h.svg
    .class("block size-full overflow-visible", extra)
    .attrs({ viewBox: "-66 -66 132 132", "aria-hidden": "true" })
    .children(...ShapeArt(h, shapeOf(shape), paintOf(color)))

export interface ShelfItemOptions<M> {
  readonly key: string
  readonly shape: string
  readonly color: string
  readonly label: string
  readonly taken: boolean
  readonly hint: boolean
  readonly wrong: boolean
  readonly wiggles: number
  readonly message: M | null
}

export const ShelfItem = <M>(h: Html.H<M>, options: ShelfItemOptions<M>) => {
  const button = h.button
    .key(options.key)
    .class(
      "relative grid place-items-center min-h-0 min-w-0 size-full px-[4%] pt-[4%] pb-[20px] rounded-4xl @container-size transition-[scale,opacity] duration-300 ease-out active:scale-90 motion-reduce:transition-none",
      options.taken ? "scale-50 opacity-0 pointer-events-none" : "scale-100 opacity-100",
      options.hint && "bg-sun/60 outline-4 outline-sun motion-safe:animate-pulse"
    )
    .attrs({ type: "button", "aria-label": options.label, "data-color": options.color })
    .disabled(options.taken || options.message === null)
  const clickable = options.message === null ? button : button.on("click", options.message)
  return clickable.children(
    h.span
      .key(`art-${options.wrong ? options.wiggles : "still"}`)
      .class(
        "block size-[min(100cqw,100cqh,360px)] drop-shadow-[3px_4px_0_rgba(42,35,80,0.25)]",
        options.wrong && "motion-safe:animate-[swirl_0.45s_ease-out_2]"
      )
      .children(ItemArt(h, options.shape, options.color))
  )
}

export const Swatch = <M>(h: Html.H<M>, color: string, size: string, done: boolean) => {
  const parents = marketParents(color)
  const blob = h.span
    .class("relative grid place-items-center flex-none border-4 border-ink rounded-full shadow-hard-3", size)
    .style({ background: marketHex(color) })
    .children(
      h.span.class("absolute left-[18%] top-[14%] w-[30%] h-[22%] rounded-full bg-white/60 -rotate-30"),
      done &&
        h.span
          .class(
            "relative grid place-items-center size-[60%] border-3 border-ink rounded-full bg-mint motion-safe:animate-swirl"
          )
          .children(Icon(h, "check", "size-[70%]"))
    )
  return parents === null
    ? blob
    : h.span
        .class("relative flex items-center")
        .children(
          h.span
            .class("absolute inset-x-[-14px] top-1/2 -mt-2.5 h-5 border-3 border-ink rounded-full")
            .style({ background: `linear-gradient(90deg, ${marketHex(parents[0])}, ${marketHex(parents[1])})` }),
          blob
        )
}

export const Awning = <M>(h: Html.H<M>) =>
  h.div
    .class("relative flex-none h-9 -mx-[4px] -mt-[4px] border-4 border-ink rounded-t-4xl compact:h-7")
    .style({
      background: `repeating-linear-gradient(90deg, ${MarketDecor.awning} 0 36px, ${MarketDecor.awningLight} 36px 72px)`
    })
    .attr("aria-hidden", "true")
    .children(
      h.span.class("absolute inset-x-0 -bottom-[14px] h-3.5").style({
        background: `radial-gradient(circle at 18px 0, ${MarketDecor.awning} 13px, transparent 14px) 0 0 / 72px 14px repeat-x, radial-gradient(circle at 54px 0, ${MarketDecor.awningLight} 13px, transparent 14px) 0 0 / 72px 14px repeat-x`
      })
    )
