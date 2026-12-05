import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export const HeadRow = <M, C extends View.Children<M>>(h: Html.H<M>, options: { readonly children: C }) =>
  h.div
    .class("[grid-area:head] flex items-center gap-3 min-w-0 [&>header]:flex-1 [&>header]:min-w-0")
    .children(options.children)
