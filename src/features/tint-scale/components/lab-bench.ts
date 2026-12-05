import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { TintDecor, TintPaint } from "../../../constants/tint-scale.ts"
import { unitsInOrder, unitsOf } from "../../../engine/tint-scale.ts"
import type { Ingredient, Recipe, TintStatus } from "../../../engine/tint-scale.ts"

export interface JarOptions {
  readonly id: string
  readonly recipe: Recipe
  readonly capacity: number
  readonly color: string | null
  readonly label: string
  readonly drop: { readonly key: number; readonly ingredient: Ingredient } | null
  readonly wobble: number
  readonly glow: boolean
  readonly unit: string
}

export const Beads = <M>(h: Html.H<M>, recipe: Recipe, capacity: number, secret: string | null) => {
  if (secret !== null) {
    return h.span
      .class(
        "justify-self-center inline-flex items-center gap-1 h-8 mt-2 px-2.5 border-3 border-ink rounded-full bg-lilac font-display text-[1.1rem] leading-none"
      )
      .attrs({ title: secret, "aria-label": secret })
      .children(Icon(h, "question", "size-5"))
  }
  const filled = unitsInOrder(recipe)
  return h.span
    .class(
      "justify-self-center flex flex-wrap justify-center items-center gap-1 max-w-[calc(var(--jar-w)+24px)] min-h-8 mt-2"
    )
    .attr("aria-hidden", "true")
    .children(
      Array.from({ length: capacity }, (_, index) => {
        const ingredient = filled[index]
        return h.span
          .key(`bead-${index}-${ingredient ?? "none"}`)
          .class(
            "rounded-full",
            ingredient === undefined
              ? "size-2.5 bg-ink/25"
              : "size-[clamp(16px,4cqh,26px)] border-3 border-ink shadow-hard-2 motion-safe:animate-swirl"
          )
          .style(ingredient === undefined ? {} : { background: TintPaint[ingredient] })
      })
    )
}

const Notches = <M>(h: Html.H<M>, capacity: number) =>
  Array.from({ length: capacity - 1 }, (_, index) =>
    h.span
      .key(`notch-${index}`)
      .class("absolute left-0 w-[24%] h-[3px] rounded-r-full bg-ink/45")
      .style({ bottom: `calc(${((index + 1) / capacity) * 100}% - 1.5px)` })
  )

const FallingDrop = <M>(h: Html.H<M>, key: number, ingredient: Ingredient) =>
  h.span
    .key(`drop-${key}`)
    .class(
      "absolute left-1/2 -top-2 z-10 -ml-3 w-6 h-8 border-3 border-ink rounded-[50%_50%_50%_50%/62%_62%_38%_38%] translate-y-16 opacity-0 starting:-translate-y-14 starting:opacity-100 [transition:translate_0.42s_ease-in,opacity_0.16s_ease-in_0.36s] motion-reduce:hidden"
    )
    .style({ background: TintPaint[ingredient] })
    .attr("aria-hidden", "true")

export const Jar = <M>(h: Html.H<M>, options: JarOptions) => {
  const units = unitsOf(options.recipe)
  const level = Math.min(1, units / options.capacity)
  return h.div
    .key(`${options.id}-${options.wobble}`)
    .class("relative z-[2] justify-self-center", options.wobble > 0 && "motion-safe:animate-[swirl_0.5s_ease-out_2]")
    .attrs({ role: "img", "aria-label": options.label })
    .children(
      options.drop !== null && FallingDrop(h, options.drop.key, options.drop.ingredient),
      h.span
        .class("absolute -top-2.5 -inset-x-2 z-[1] h-5 border-4 border-ink rounded-full")
        .style({ background: TintDecor.glass }),
      h.div
        .class(
          "relative w-(--jar-w) overflow-hidden border-4 border-ink rounded-[10px_10px_34px_34px] shadow-hard-5",
          options.glow && "outline-[6px] outline-offset-[3px] outline-sun"
        )
        .style({ height: `calc(${options.capacity} * ${options.unit})`, background: TintDecor.glassInside })
        .children(
          h.span
            .class(
              "absolute inset-x-0 bottom-0 transition-[height,background-color] duration-500 ease-out motion-reduce:transition-none"
            )
            .style({ height: `${level * 100}%`, background: options.color ?? TintDecor.water })
            .children(
              units > 0 && h.span.class("absolute inset-x-0 top-0 h-2.5 rounded-[50%] bg-white/35"),
              options.drop !== null &&
                h.span
                  .key(`ripple-${options.drop.key}`)
                  .class(
                    "absolute left-1/2 top-0 -ml-[30%] w-[60%] h-4 -mt-2 border-3 border-white/80 rounded-[50%] scale-150 opacity-0 starting:scale-25 starting:opacity-100 transition-[scale,opacity] duration-700 ease-out motion-reduce:hidden"
                  )
            ),
          ...Notches(h, options.capacity),
          h.span.class("absolute left-[14%] top-[8%] bottom-[14%] w-[9%] rounded-full bg-white/45")
        )
    )
}

export const MatchBadge = <M>(h: Html.H<M>, status: TintStatus) =>
  h.span
    .key(`badge-${status}`)
    .class(
      "grid place-items-center flex-none size-16 border-4 border-ink rounded-full shadow-hard-3 font-display text-[2rem] leading-none motion-safe:animate-swirl compact:size-12 compact:text-[1.5rem]",
      status === "solved"
        ? "bg-mint scale-110"
        : status === "same"
          ? "bg-sun"
          : status === "spoiled"
            ? "bg-pink text-white"
            : "bg-card"
    )
    .attr("aria-hidden", "true")
    .children(
      status === "solved"
        ? Icon(h, "check", "size-9 compact:size-7")
        : status === "same"
          ? "="
          : status === "spoiled"
            ? "!"
            : "?"
    )

export const Bridge = <M>(h: Html.H<M>, color: string) =>
  h.span
    .class(
      "pointer-events-none absolute z-[3] left-[16%] right-[16%] -top-[16%] h-[42%] rounded-t-full border-[16px] border-b-0 border-ink opacity-100 scale-100 starting:opacity-0 starting:scale-75 transition-[opacity,scale] duration-700 ease-out motion-reduce:transition-none compact:border-x-[13px] compact:border-t-[13px]"
    )
    .style({ filter: `drop-shadow(0 0 18px ${TintDecor.bridge})` })
    .attr("aria-hidden", "true")
    .children(
      h.span
        .class(
          "absolute -left-[13px] -right-[13px] -top-[13px] -bottom-px rounded-t-full border-[10px] border-b-0 compact:-left-[10px] compact:-right-[10px] compact:-top-[10px] compact:border-x-[7px] compact:border-t-[7px]"
        )
        .style({ borderColor: color }),
      h.span
        .class("absolute -top-10 left-1/2 -ml-7 text-sun motion-safe:animate-spin [animation-duration:3s]")
        .children(Icon(h, "sparkle", "size-14 drop-shadow-[2px_2px_0_var(--color-ink)]"))
    )

export interface DropperOptions<M> {
  readonly ingredient: Ingredient
  readonly label: string
  readonly message: M
  readonly disabled: boolean
  readonly glow: boolean
}

export const Dropper = <M>(h: Html.H<M>, options: DropperOptions<M>) => {
  const paint = TintPaint[options.ingredient]
  return h.button
    .key(options.ingredient)
    .class(
      "group relative flex flex-col items-center w-[84px] pt-1 pb-1.5 rounded-4xl transition-transform duration-120 active:scale-90 disabled:opacity-45 motion-reduce:transition-none compact:w-[72px]",
      options.glow && "bg-sun/70 outline-4 outline-offset-2 outline-sun motion-safe:animate-bounce"
    )
    .attrs({ type: "button", "aria-label": options.label, title: options.label })
    .disabled(options.disabled)
    .on("click", options.message)
    .children(
      h.span
        .class(
          "relative w-14 h-12 border-4 border-ink rounded-[50%_50%_18px_18px] shadow-hard-2 compact:w-12 compact:h-10"
        )
        .style({ background: paint })
        .children(h.span.class("absolute left-[18%] top-[16%] w-[26%] h-[30%] rounded-full bg-white/60")),
      h.span.class("w-16 h-3 -mt-0.5 border-3 border-ink rounded-md bg-card compact:w-14"),
      h.span
        .class("relative w-7 h-12 -mt-0.5 overflow-hidden border-4 border-ink rounded-b-2xl bg-white compact:h-10")
        .children(h.span.class("absolute inset-x-0 bottom-0 h-[62%]").style({ background: paint })),
      h.span
        .class("w-3 h-3 -mt-1 rounded-full border-3 border-ink group-active:translate-y-1 transition-transform")
        .style({ background: paint })
    )
}
