import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export const toySurface =
  "absolute inset-0 overflow-hidden border-3 border-ink rounded-4xl bg-white shadow-hard-6 touch-none select-none cursor-crosshair [-webkit-touch-callout:none]"

export const ToyStage = <M, S extends View.Children<M>, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly surface: S; readonly overlay: C }
) =>
  h.div
    .class("relative w-[min(100cqw-10px,100cqh-10px)] aspect-square max-w-full")
    .children(
      options.surface,
      h.div.class("absolute inset-0 pointer-events-none rounded-4xl overflow-hidden").children(options.overlay)
    )

export const ToyHint = <M>(h: Html.H<M>, message: string, place: "top" | "bottom" = "bottom") =>
  h.p
    .key(message)
    .class(
      "absolute left-1/2 -translate-x-1/2 w-max max-w-[88%] m-0 px-4 py-2 border-3 border-ink rounded-full bg-sun font-display text-[1.1rem] leading-tight text-center text-balance shadow-hard-3 pointer-events-none motion-safe:animate-swirl compact:text-[0.95rem]",
      place === "top" ? "top-[5%]" : "bottom-[5%]"
    )
    .attr("role", "status")
    .children(message)

export const ToyNotice = <M>(h: Html.H<M>, message: string) =>
  h.p
    .key(message)
    .class(
      "absolute top-3 left-1/2 -translate-x-1/2 w-max max-w-[90%] m-0 px-4 py-2 border-3 border-ink rounded-2xl bg-butter shadow-hard-3 text-center text-[1rem] leading-tight motion-safe:animate-swirl"
    )
    .attr("role", "status")
    .children(message)
