import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { ui } from "../../styles/ui.ts"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"

export type FinishLook = "board" | "spotlight" | "medal" | "top" | "bottom" | "side" | "panel" | "strip" | "showcase"

export type FinishCardOptions<Art, Actions, Aside = never, Extra = never> = {
  readonly title: string
  readonly detail?: string | null
  readonly levelUp?: string | null
  readonly art?: Art
  readonly aside?: Aside
  readonly extra?: Extra
  readonly actions: Actions
} & ({ readonly look: "board"; readonly backdrop: string } | { readonly look: Exclude<FinishLook, "board"> })

interface FinishStyle {
  readonly frame: string | null
  readonly card: string
  readonly title: string
  readonly detail: string
  readonly art: string
  readonly artPlace: "first" | "last" | "beside"
  readonly actions: string
}

const centeredDetail = "m-0 text-muted text-center text-balance leading-snug"

const floating = (place: string, title: string): FinishStyle => ({
  frame: null,
  card: `absolute flex flex-col items-center p-4 border-3 border-ink rounded-4xl bg-card shadow-hard-6 motion-safe:animate-swirl ${place}`,
  title: `m-0 font-display text-[1.6rem] leading-tight text-center text-balance ${title}`,
  detail: centeredDetail,
  art: "flex items-end justify-center gap-2",
  artPlace: "last",
  actions: "flex flex-wrap justify-center gap-2.5 w-full narrow:gap-2"
})

const edge = (side: string) =>
  floating(
    `inset-x-0 z-10 mx-auto gap-3 w-[min(460px,calc(100%-16px))] narrow:gap-2 narrow:p-3 ${side}`,
    "narrow:text-[1.3rem]"
  )

const FinishStyles: Record<FinishLook, FinishStyle> = {
  board: {
    frame: "absolute inset-0 grid place-items-center p-2",
    card: `flex flex-col items-center gap-3 w-[min(460px,100%)] max-h-full overflow-auto p-5 ${ui.popup} motion-safe:animate-swirl text-center compact:p-4 compact:gap-2`,
    title: "m-0 font-display text-[1.7rem] leading-tight text-balance compact:text-[1.35rem]",
    detail: "m-0 text-muted text-[1rem] compact:text-[0.9rem]",
    art: "flex items-end gap-2",
    artPlace: "first",
    actions: "flex flex-wrap justify-center gap-2.5"
  },
  spotlight: {
    frame: "absolute inset-0 z-20 grid place-items-center p-3 bg-bg/70 backdrop-blur-[2px]",
    card: "flex flex-col items-center gap-4 w-[min(460px,100%)] p-6 border-4 border-ink rounded-5xl bg-card shadow-hard-8 motion-safe:animate-swirl narrow:gap-3 narrow:p-4",
    title: "m-0 font-display text-[2rem] leading-tight text-center text-balance narrow:text-[1.55rem]",
    detail: centeredDetail,
    art: "flex items-end justify-center gap-2",
    artPlace: "first",
    actions: "flex flex-wrap justify-center gap-3 w-full compact:flex-col compact:[&>*]:flex-none"
  },
  medal: {
    frame:
      "absolute inset-0 z-20 grid place-items-center p-3 bg-bg/75 opacity-100 starting:opacity-0 transition-opacity duration-500 motion-reduce:transition-none",
    card: "relative flex flex-col items-center gap-4 w-[min(540px,100%)] px-5 pt-12 pb-5 border-4 border-ink rounded-5xl bg-card shadow-hard-8 scale-100 starting:scale-75 transition-[scale] duration-500 ease-out motion-reduce:transition-none narrow:gap-3 narrow:px-3 narrow:pb-4",
    title: "m-0 font-display text-[2rem] leading-tight text-center text-balance narrow:text-[1.5rem]",
    detail: centeredDetail,
    art: "flex flex-wrap justify-center gap-2.5",
    artPlace: "last",
    actions: "flex flex-wrap justify-center gap-2.5 narrow:gap-2"
  },
  top: edge("top-2"),
  bottom: edge("bottom-3"),
  side: floating(
    "z-20 gap-2.5 right-2 top-1/2 -translate-y-1/2 w-[min(340px,40%)] tall:inset-x-2 tall:top-auto tall:bottom-1 tall:translate-y-0 tall:w-auto tall:p-3 tall:gap-2",
    "compact:text-[1.3rem]"
  ),
  panel: {
    frame: null,
    card: "flex flex-col gap-3 w-full tall:gap-2",
    title: "m-0 font-display text-[1.45rem] leading-tight text-balance tall:text-[1.15rem]",
    detail: "m-0 text-muted text-[0.95rem] leading-snug",
    art: "flex items-end justify-center gap-2",
    artPlace: "first",
    actions: "grid grid-cols-1 gap-2 tall:grid-cols-2 tall:[&>:last-child:nth-child(odd)]:col-span-2"
  },
  strip: {
    frame: null,
    card: `flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-2.5 ${ui.panel} motion-safe:animate-swirl compact:px-2 compact:py-2`,
    title:
      "m-0 flex items-center gap-2 font-display text-[1.6rem] leading-tight text-center text-balance compact:text-[1.3rem]",
    detail: `basis-full ${centeredDetail}`,
    art: "flex items-end justify-center gap-2",
    artPlace: "first",
    actions: "flex flex-wrap justify-center gap-2.5 compact:gap-2"
  },
  showcase: {
    frame: "flex flex-row items-center justify-center gap-5 min-h-full py-1 tall:flex-col tall:gap-3",
    card: "flex flex-col items-center gap-3 w-[min(560px,100%)] p-4 border-3 border-ink rounded-4xl bg-card shadow-hard-6 motion-safe:animate-swirl compact:p-3 compact:gap-2",
    title: "m-0 font-display text-[1.5rem] leading-tight text-center text-balance compact:text-[1.2rem]",
    detail: centeredDetail,
    art: "contents",
    artPlace: "beside",
    actions: "flex flex-wrap justify-center gap-2.5"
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

const Title = <M>(h: Html.H<M>, look: FinishLook, style: FinishStyle, title: string) => {
  if (look === "panel") {
    return PanelTitle(h, style, title)
  }
  if (look === "strip") {
    return h.p.class(style.title).children(Icon(h, "sparkle", "flex-none size-8 text-sun"), title)
  }
  return h.p.class(style.title).children(title)
}

export const FinishCard = <
  M,
  Actions extends View.Children<M>,
  Art extends View.Children<M> = never,
  Aside extends View.Children<M> = never,
  Extra extends View.Children<M> = never
>(
  h: Html.H<M>,
  options: FinishCardOptions<Art, Actions, Aside, Extra>
) => {
  const style = FinishStyles[options.look]
  const art =
    options.art !== undefined &&
    h.div
      .class(style.art)
      .attr("aria-hidden", options.look === "board" ? "true" : undefined)
      .children(options.art)
  const title = Title(h, options.look, style, options.title)
  const card = h.div
    .class(style.card)
    .attr("role", "status")
    .children(
      options.look === "medal" && Medal(h),
      style.artPlace === "first" && art,
      options.aside === undefined
        ? title
        : h.div.class("flex items-center justify-center gap-2.5").children(title, options.aside),
      options.detail !== undefined && options.detail !== null && h.p.class(style.detail).children(options.detail),
      options.levelUp !== undefined &&
        options.levelUp !== null &&
        h.span
          .class(
            "inline-flex items-center gap-1.5 px-3 py-1 border-3 border-ink rounded-full bg-mint font-display text-[1.1rem]"
          )
          .children(Icon(h, "steps", "size-5"), options.levelUp),
      style.artPlace === "last" && art,
      options.extra,
      h.div.class(style.actions).children(options.actions)
    )
  return style.frame === null
    ? card
    : h.div
        .class(style.frame, options.look === "board" ? options.backdrop : null)
        .children(style.artPlace === "beside" && art, card)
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

export const FinishNote = <M>(
  h: Html.H<M>,
  options: { readonly icon: IconName; readonly title: string; readonly text: string }
) =>
  h.div
    .class("flex items-center gap-3 w-full p-3 border-3 border-ink rounded-3xl bg-leaf text-left narrow:p-2.5")
    .children(
      h.span
        .class("grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card")
        .children(Icon(h, options.icon, "size-7")),
      h.span
        .class("flex flex-col gap-0.5 min-w-0")
        .children(
          h.span.class("font-display text-[1rem] leading-none text-muted").children(options.title),
          h.span.class("text-[1rem] leading-snug narrow:text-[0.92rem]").children(options.text)
        )
    )
