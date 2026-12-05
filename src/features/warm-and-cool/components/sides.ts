import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { SideColors } from "../../../constants/warm-and-cool.ts"
import type { Side } from "../../../engine/warm-and-cool.ts"
import { starPath } from "../../../components/game-kit/star-path.ts"
import { animate } from "../../../components/game-kit/motion.ts"

const SunArt = <M>(h: Html.H<M>) =>
  h.svg
    .class("block size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.g.class("origin-center [transform-box:fill-box] motion-safe:animate-[spin_26s_linear_infinite]").children(
        Array.from({ length: 12 }, (_, index) =>
          h.path.key(String(index)).attrs({
            d: "M50 2l6 16H44z",
            fill: SideColors.sunRay,
            stroke: Ink,
            "stroke-width": "3",
            "stroke-linejoin": "round",
            transform: `rotate(${index * 30} 50 50)`
          })
        )
      ),
      h.circle.attrs({ cx: "50", cy: "50", r: "27", fill: SideColors.sun, stroke: Ink, "stroke-width": "4" }),
      h.path.attrs({
        d: "M39 54c4 6 18 6 22 0",
        fill: "none",
        stroke: Ink,
        "stroke-width": "3.5",
        "stroke-linecap": "round"
      }),
      h.circle.attrs({ cx: "41", cy: "44", r: "3", fill: Ink }),
      h.circle.attrs({ cx: "59", cy: "44", r: "3", fill: Ink })
    )

const CampfireArt = <M>(h: Html.H<M>) =>
  h.svg
    .class("block size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 80", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: "M50 60C28 58 30 36 40 24c2 10 8 12 10 4 2-12 0-18 8-26 6 16 20 26 16 44-2 10-10 14-24 14z",
        fill: SideColors.flame,
        stroke: Ink,
        "stroke-width": "3.5",
        "stroke-linejoin": "round"
      }),
      h.path.attrs({
        d: "M50 58c-10-2-10-12-4-20 2 6 6 6 8 0 6 6 8 18-4 20z",
        fill: SideColors.flameCore,
        stroke: Ink,
        "stroke-width": "3",
        "stroke-linejoin": "round"
      }),
      h.path.attrs({
        d: "M18 66l62 8 M20 76l60-10",
        stroke: Ink,
        "stroke-width": "12",
        "stroke-linecap": "round"
      }),
      h.path.attrs({
        d: "M18 66l62 8 M20 76l60-10",
        stroke: SideColors.log,
        "stroke-width": "6",
        "stroke-linecap": "round"
      })
    )

const SnowArt = <M>(h: Html.H<M>) =>
  h.svg
    .class("block size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.g.class("origin-center [transform-box:fill-box] motion-safe:animate-[spin_30s_linear_infinite]").children(
        h.path.attrs({
          d: "M50 6v88 M12 28l76 44 M12 72l76-44 M50 6l-8 10 M50 6l8 10 M50 94l-8-10 M50 94l8-10 M12 28l13 1 M12 28l5 12 M88 72l-13-1 M88 72l-5-12 M12 72l13-1 M12 72l5-12 M88 28l-13 1 M88 28l-5 12",
          stroke: Ink,
          "stroke-width": "9",
          "stroke-linecap": "round"
        }),
        h.path.attrs({
          d: "M50 6v88 M12 28l76 44 M12 72l76-44 M50 6l-8 10 M50 6l8 10 M50 94l-8-10 M50 94l8-10 M12 28l13 1 M12 28l5 12 M88 72l-13-1 M88 72l-5-12 M12 72l13-1 M12 72l5-12 M88 28l-13 1 M88 28l-5 12",
          stroke: SideColors.snow,
          "stroke-width": "4.5",
          "stroke-linecap": "round"
        })
      )
    )

const SeaArt = <M>(h: Html.H<M>) =>
  h.svg
    .class("block size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 60", preserveAspectRatio: "none", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: "M0 18q12-10 25 0t25 0 25 0 25 0V60H0z",
        fill: SideColors.sea,
        stroke: Ink,
        "stroke-width": "3"
      }),
      h.path.attrs({
        d: "M0 36q12-10 25 0t25 0 25 0 25 0V60H0z",
        fill: SideColors.seaDeep,
        stroke: Ink,
        "stroke-width": "3"
      })
    )

const FrostStars = <M>(h: Html.H<M>, key: number) =>
  h.svg
    .key(`frost-${key}`)
    .class("absolute inset-0 size-full pointer-events-none motion-reduce:hidden")
    .attrs({ viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" })
    .children(
      [
        { x: 20, y: 30, r: 7, delay: "0ms" },
        { x: 75, y: 22, r: 5, delay: "120ms" },
        { x: 60, y: 60, r: 8, delay: "220ms" },
        { x: 30, y: 72, r: 5, delay: "320ms" },
        { x: 84, y: 76, r: 6, delay: "160ms" }
      ].map((star, index) =>
        h.path
          .key(String(index))
          .class("[transform-box:fill-box] origin-center animate-reveal-star")
          .style({ animationDelay: star.delay })
          .attrs({
            d: starPath(star.x, star.y, star.r),
            fill: SideColors.frost,
            stroke: SideColors.coolGlow,
            "stroke-width": "1"
          })
      )
    )

export const SideZone = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: {
    readonly side: Side
    readonly label: string
    readonly title: string
    readonly count: number
    readonly hinted: boolean
    readonly message: M
    readonly children: C
  }
) => {
  const warm = options.side === "warm"
  return h.div
    .class(
      "relative flex flex-col min-h-0 min-w-0 overflow-hidden border-4 border-ink rounded-5xl shadow-hard-5 cursor-pointer outline-offset-4 transition-transform duration-200 data-drop-over:outline-6 data-drop-over:outline-sun data-drop-over:scale-[1.02] motion-reduce:transition-none narrow:rounded-3xl narrow:border-3",
      options.hinted ? "outline-6 outline-sun motion-safe:animate-pulse" : "outline-0"
    )
    .style({
      background: warm
        ? `linear-gradient(180deg, ${SideColors.warmSky} 0%, ${SideColors.warmHill} 100%)`
        : `linear-gradient(180deg, ${SideColors.coolSky} 0%, ${SideColors.coolGlow} 100%)`
    })
    .attrs({ role: "button", "aria-label": options.label })
    .attr("data-drop-id", options.side)
    .on("click", options.message)
    .children(
      h.span
        .key(`glow-${options.count}`)
        .class("absolute inset-0 pointer-events-none opacity-0")
        .style({
          background: warm
            ? `radial-gradient(circle at 50% 30%, ${SideColors.sun} 0%, ${SideColors.warmGlow} 45%, transparent 75%)`
            : `radial-gradient(circle at 50% 30%, ${SideColors.frost} 0%, ${SideColors.coolGlow} 50%, transparent 80%)`
        })
        .onMount(animate("flash")),
      !warm && options.count > 0 && FrostStars(h, options.count),
      h.div
        .class(
          "relative z-1 flex items-center justify-center gap-2 pt-2 px-2 narrow:flex-col narrow:gap-1 narrow:pt-1.5"
        )
        .children(
          h.span.class("flex-none size-[clamp(52px,min(16cqw,14cqh),120px)]").children(warm ? SunArt(h) : SnowArt(h)),
          h.span
            .class(
              "px-3 py-0.5 border-3 border-ink rounded-full font-display text-[clamp(1rem,2.4cqmin,1.5rem)] leading-tight shadow-hard-2",
              warm ? "bg-sun" : "bg-card"
            )
            .children(options.title)
        ),
      h.div
        .class(
          "relative z-1 flex-1 flex flex-wrap content-start justify-center gap-1 min-h-0 p-2 overflow-hidden narrow:p-1.5"
        )
        .children(options.children),
      h.div
        .class("relative flex-none h-[clamp(40px,13cqh,110px)] pointer-events-none", warm && "flex justify-center")
        .children(warm ? h.span.class("block h-full aspect-[5/4]").children(CampfireArt(h)) : SeaArt(h))
    )
}

export const LandedItem = <M, C extends View.Children<M>>(h: Html.H<M>, key: string, fresh: boolean, children: C) => {
  const item = h.span.key(key).class("block size-[clamp(38px,min(10cqw,9cqh),72px)]")
  return (fresh ? item.onMount(animate("land")) : item).children(children)
}

export const Basket = <M, C extends View.Children<M>>(h: Html.H<M>, label: string, children: C) =>
  h.div
    .class("relative flex flex-col items-center w-full max-w-[640px] mx-auto")
    .attrs({ role: "group", "aria-label": label })
    .children(
      h.div
        .class(
          "relative z-1 flex items-end justify-center gap-[clamp(8px,3cqw,28px)] min-h-[clamp(64px,13cqh,112px)] -mb-[clamp(10px,2cqh,18px)]"
        )
        .children(children),
      h.div
        .class("w-full h-[clamp(40px,8cqh,64px)] border-4 border-ink rounded-b-[40px] rounded-t-xl shadow-hard-3")
        .style({
          background: `repeating-linear-gradient(90deg, ${SideColors.basket} 0 18px, ${SideColors.basketEdge} 18px 21px)`
        })
    )
