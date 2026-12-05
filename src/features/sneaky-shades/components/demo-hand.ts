import { Component, Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Schema } from "effect"
import { AppConfig } from "../../../config.ts"
import { ShadeColors } from "../../../constants/sneaky-shades.ts"
import { reducedMotion } from "../../../platform/motion.ts"

export const DemoPath = Schema.Literals(["tap", "slide", "drag"])
export type DemoPath = typeof DemoPath.Type

const Frames: Readonly<Record<DemoPath, ReadonlyArray<Keyframe>>> = {
  tap: [
    { transform: "translate(-20%, 30%) scale(1)", opacity: 0 },
    { transform: "translate(0, 0) scale(1)", opacity: 1, offset: 0.3 },
    { transform: "translate(0, 0) scale(0.8)", offset: 0.45 },
    { transform: "translate(0, 0) scale(1)", offset: 0.6 },
    { transform: "translate(0, 0) scale(1)", opacity: 1, offset: 0.85 },
    { transform: "translate(0, 0) scale(1)", opacity: 0 }
  ],
  slide: [
    { transform: "translateX(-120%)", opacity: 0 },
    { transform: "translateX(-120%)", opacity: 1, offset: 0.15 },
    { transform: "translateX(120%)", opacity: 1, offset: 0.7 },
    { transform: "translateX(120%)", opacity: 0 }
  ],
  drag: [
    { left: "25%", opacity: 0, transform: "translate(-50%, -50%) scale(1)" },
    { left: "25%", opacity: 1, transform: "translate(-50%, -50%) scale(0.85)", offset: 0.15 },
    { left: "75%", opacity: 1, transform: "translate(-50%, -50%) scale(0.85)", offset: 0.7 },
    { left: "75%", opacity: 0, transform: "translate(-50%, -50%) scale(1)" }
  ]
}

const PlayDemo = Mount.make("PlayDemo", { args: { path: DemoPath } }, (node: HTMLElement, { path }) =>
  Effect.sync(() => {
    if (!reducedMotion()) {
      node.animate([...Frames[path]], {
        duration: AppConfig.sneakyShades.demoMs,
        iterations: Number.POSITIVE_INFINITY,
        easing: "ease-in-out"
      })
    }
  }).pipe(Effect.as(Component.noop))
)

export const DemoHand = <M>(h: Html.H<M>, path: DemoPath, place: string) =>
  h.span
    .class("absolute z-20 pointer-events-none", place)
    .attr("aria-hidden", "true")
    .onMount(PlayDemo({ path }))
    .children(
      h.svg
        .class("size-16 drop-shadow-[3px_3px_0_var(--color-ink)]")
        .attrs({ viewBox: "0 0 64 64" })
        .children(
          h.circle.attrs({ cx: "32", cy: "32", r: "26", fill: ShadeColors.hand, "fill-opacity": "0.45" }),
          h.path.attrs({
            d: "M26 52 L20 34 Q18 28 23 28 Q27 28 28 33 L29 36 L29 14 Q29 9 33 9 Q37 9 37 14 L37 30 L46 32 Q51 33 50 39 L47 52 Z",
            fill: ShadeColors.hand,
            stroke: ShadeColors.ink,
            "stroke-width": "3",
            "stroke-linejoin": "round"
          })
        )
    )
