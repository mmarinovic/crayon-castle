import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { button } from "../../styles/ui.ts"

export const pickerFrame =
  "flex flex-col gap-5 min-h-dvh max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+32px)] pl-(--gutter-left) pr-(--gutter-right) narrow:gap-4"

export const TipChip = <M>(h: Html.H<M>, tip: string, icon: IconName = "sparkle") =>
  h.p
    .class(
      "m-0 inline-flex items-center gap-2 max-w-full px-3.5 py-1.5 border-2 border-ink rounded-full bg-butter text-[0.98rem] leading-snug narrow:text-[0.9rem] narrow:px-3 narrow:py-1"
    )
    .children(Icon(h, icon, "size-5 flex-none"), h.span.class("min-w-0").children(tip))

export const LevelGrid = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly label: string; readonly columns: 3 | 4; readonly children: C }
) =>
  h.section
    .class("flex flex-col gap-3")
    .children(
      h.h2.class("m-0 font-display text-[1.4rem] leading-tight").children(options.label),
      h.div
        .class("grid gap-5 narrow:grid-cols-2 narrow:gap-3", options.columns === 4 ? "grid-cols-4" : "grid-cols-3")
        .children(options.children)
    )

export const LevelCard = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly number: number
    readonly title: string
    readonly tip: string
    readonly done: boolean
    readonly doneLabel: string
    readonly tone: string
    readonly message: M
    readonly art: C
  }
) =>
  h.button
    .key(options.key)
    .class(
      "group relative flex flex-col gap-2.5 p-3 border-3 border-ink rounded-4xl shadow-hard-5 text-left transition-transform duration-150 hover:-rotate-[1.2deg] hover:-translate-y-0.5 active:rotate-0 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none narrow:p-2 narrow:rounded-3xl narrow:shadow-hard-3",
      options.tone
    )
    .attrs({ type: "button", "aria-label": `${options.title}. ${options.tip}` })
    .on("click", options.message)
    .children(
      h.span
        .class(
          "relative grid place-items-center aspect-square overflow-hidden border-3 border-ink rounded-3xl bg-card narrow:rounded-2xl"
        )
        .children(options.art),
      h.span
        .class("flex items-center gap-2 px-0.5")
        .children(
          h.span
            .class(
              "grid place-items-center flex-none size-9 border-3 border-ink rounded-full bg-sun font-display text-[1.2rem] leading-none narrow:size-8 narrow:text-[1.05rem]"
            )
            .children(String(options.number)),
          h.span.class("font-display text-[1.25rem] leading-[1.05] narrow:text-[1.02rem]").children(options.title)
        ),
      h.span.class("px-0.5 text-muted text-[0.92rem] leading-snug narrow:hidden").children(options.tip),
      options.done &&
        h.span
          .class(
            "absolute -top-3 -right-3 grid place-items-center size-12 border-3 border-ink rounded-full bg-mint shadow-hard-3 narrow:size-10 narrow:-top-2.5 narrow:-right-2.5"
          )
          .attrs({ role: "img", "aria-label": options.doneLabel })
          .children(Icon(h, "check", "size-7 narrow:size-6"))
    )

export const SideLabel = <M>(h: Html.H<M>, label: string) =>
  h.h2.class("m-0 text-muted font-display text-[0.8rem] tracking-[0.08em] uppercase tall:sr-only").children(label)

export const StatusBubble = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly key: string; readonly tone?: string; readonly children: C }
) =>
  h.p
    .key(options.key)
    .class(
      "m-0 flex items-center gap-2.5 min-h-14 px-3 py-2 border-3 border-ink rounded-3xl font-display text-[1.15rem] leading-tight text-balance motion-safe:animate-swirl tall:min-h-11 tall:py-1.5 tall:text-[1.02rem]",
      options.tone ?? "bg-butter"
    )
    .attr("role", "status")
    .children(options.children)

export const ToolButton = <M>(
  h: Html.H<M>,
  options: {
    readonly icon: IconName
    readonly label: string
    readonly message: M
    readonly tone?: "plain" | "primary" | "done"
    readonly glow?: boolean
    readonly disabled?: boolean
    readonly iconOnlyWhenTall?: boolean
  }
) =>
  h.button
    .class(
      button(options.tone ?? "plain", "gap-2"),
      "justify-center min-h-13 px-2.5 text-[1rem] disabled:opacity-40 tall:min-h-12 tall:gap-1.5 tall:px-2 tall:text-[0.92rem]",
      "flex-1 basis-[118px] min-w-0",
      options.iconOnlyWhenTall === true && "tall:flex-none tall:basis-auto tall:w-14 tall:px-0",
      options.glow === true && "outline-4 outline-offset-2 outline-sun motion-safe:animate-nudge"
    )
    .attrs({ type: "button", "aria-label": options.label })
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(
      Icon(h, options.icon, "size-6 flex-none"),
      h.span.class("truncate", options.iconOnlyWhenTall === true && "tall:sr-only").children(options.label)
    )

export const ToolRow = <M, C extends View.Children<M>>(h: Html.H<M>, children: C) =>
  h.div.class("flex flex-wrap gap-2 tall:flex-nowrap").children(children)
