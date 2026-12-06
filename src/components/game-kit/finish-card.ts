import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { ui } from "../../styles/ui.ts"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"

export type FinishLook = "board" | "spotlight" | "medal" | "top" | "bottom" | "panel"

export type FinishCardOptions<Art, Actions> = {
  readonly title: string
  readonly detail?: string | null
  readonly levelUp?: string | null
  readonly art?: Art
  readonly actions: Actions
} & ({ readonly look: "board"; readonly backdrop: string } | { readonly look: Exclude<FinishLook, "board"> })

interface FinishStyle {
  readonly frame: string | null
  readonly card: string
  readonly title: string
  readonly art: string
  readonly artFirst: boolean
  readonly actions: string
}

const floating = (edge: string): FinishStyle => ({
  frame: null,
  card: `absolute inset-x-0 z-10 mx-auto flex flex-col items-center gap-3 w-[min(460px,calc(100%-16px))] p-4 border-3 border-ink rounded-4xl bg-card shadow-hard-6 motion-safe:animate-swirl narrow:gap-2 narrow:p-3 ${edge}`,
  title: "m-0 font-display text-[1.6rem] leading-tight text-center text-balance narrow:text-[1.3rem]",
  art: "flex items-end justify-center gap-2",
  artFirst: false,
  actions: "flex flex-wrap justify-center gap-2.5 w-full narrow:gap-2"
})

const FinishStyles: Record<FinishLook, FinishStyle> = {
  board: {
    frame: "absolute inset-0 grid place-items-center p-2",
    card: `flex flex-col items-center gap-3 w-[min(460px,100%)] max-h-full overflow-auto p-5 ${ui.popup} motion-safe:animate-swirl text-center compact:p-4 compact:gap-2`,
    title: "m-0 font-display text-[1.7rem] leading-tight text-balance compact:text-[1.35rem]",
    art: "flex items-end gap-2",
    artFirst: true,
    actions: "flex flex-wrap justify-center gap-2.5"
  },
  spotlight: {
    frame: "absolute inset-0 z-20 grid place-items-center p-3 bg-bg/70 backdrop-blur-[2px]",
    card: "flex flex-col items-center gap-4 w-[min(460px,100%)] p-6 border-4 border-ink rounded-5xl bg-card shadow-hard-8 motion-safe:animate-swirl narrow:gap-3 narrow:p-4",
    title: "m-0 font-display text-[2rem] leading-tight text-center text-balance narrow:text-[1.55rem]",
    art: "flex items-end justify-center gap-2",
    artFirst: true,
    actions: "flex flex-wrap justify-center gap-3 w-full compact:flex-col compact:[&>*]:flex-none"
  },
  medal: {
    frame:
      "absolute inset-0 z-20 grid place-items-center p-3 bg-bg/75 opacity-100 starting:opacity-0 transition-opacity duration-500 motion-reduce:transition-none",
    card: "relative flex flex-col items-center gap-4 w-[min(540px,100%)] px-5 pt-12 pb-5 border-4 border-ink rounded-5xl bg-card shadow-hard-8 scale-100 starting:scale-75 transition-[scale] duration-500 ease-out motion-reduce:transition-none narrow:gap-3 narrow:px-3 narrow:pb-4",
    title: "m-0 font-display text-[2rem] leading-tight text-center text-balance narrow:text-[1.5rem]",
    art: "flex flex-wrap justify-center gap-2.5",
    artFirst: false,
    actions: "flex flex-wrap justify-center gap-2.5 narrow:gap-2"
  },
  top: floating("top-2"),
  bottom: floating("bottom-3"),
  panel: {
    frame: null,
    card: "flex flex-col gap-3 tall:gap-2",
    title: "m-0 font-display text-[1.45rem] leading-tight text-balance tall:text-[1.15rem]",
    art: "flex items-end justify-center gap-2",
    artFirst: true,
    actions: "grid grid-cols-1 gap-2 tall:grid-cols-2"
  }
}

const Medal = <M>(h: Html.H<M>) =>
  h.span
    .class(
      "absolute -top-11 left-1/2 -ml-11 grid place-items-center size-22 border-4 border-ink rounded-full bg-sun shadow-hard-3 motion-safe:animate-swirl"
    )
    .attr("aria-hidden", "true")
    .children(Icon(h, "sparkle", "size-12"))

const PanelTitle = <M>(h: Html.H<M>, style: FinishStyle, title: string) =>
  h.div
    .class("flex items-center gap-3")
    .children(
      h.span
        .class(
          "grid place-items-center flex-none size-14 rounded-full border-3 border-ink bg-sun shadow-hard-3 motion-safe:animate-swirl tall:size-11"
        )
        .children(Icon(h, "sparkle", "size-7 tall:size-6")),
      h.p.class(style.title).children(title)
    )

export const FinishCard = <M, Actions extends View.Children<M>, Art extends View.Children<M> = never>(
  h: Html.H<M>,
  options: FinishCardOptions<Art, Actions>
) => {
  const style = FinishStyles[options.look]
  const art =
    options.art !== undefined &&
    h.div
      .class(style.art)
      .attr("aria-hidden", options.look === "board" ? "true" : undefined)
      .children(options.art)
  const card = h.div
    .class(style.card)
    .attr("role", "status")
    .children(
      options.look === "medal" && Medal(h),
      style.artFirst && art,
      options.look === "panel" ? PanelTitle(h, style, options.title) : h.p.class(style.title).children(options.title),
      options.detail !== undefined &&
        options.detail !== null &&
        h.p
          .class(
            options.look === "board"
              ? "m-0 text-muted text-[1rem] compact:text-[0.9rem]"
              : "m-0 text-muted text-center text-balance leading-snug"
          )
          .children(options.detail),
      options.levelUp !== undefined &&
        options.levelUp !== null &&
        h.span
          .class(
            "inline-flex items-center gap-1.5 px-3 py-1 border-3 border-ink rounded-full bg-mint font-display text-[1.1rem]"
          )
          .children(Icon(h, "steps", "size-5"), options.levelUp),
      !style.artFirst && art,
      h.div.class(style.actions).children(options.actions)
    )
  return style.frame === null
    ? card
    : h.div.class(style.frame, options.look === "board" ? options.backdrop : null).children(card)
}

export const TrophyRow = <M>(h: Html.H<M>, options: { readonly count: number; readonly icon: IconName }) =>
  Array.from({ length: options.count }, (_, index) =>
    h.span
      .key(`won-${index}`)
      .class(
        "grid place-items-center size-12 border-3 border-ink rounded-full bg-sun shadow-hard-3 motion-safe:animate-swirl compact:size-10"
      )
      .style({ animationDelay: `${index * 120}ms` })
      .children(Icon(h, options.icon, "size-7 compact:size-6"))
  )
