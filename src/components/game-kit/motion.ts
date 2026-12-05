import { Component, Mount } from "@effect/ui"
import { Effect, Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { reducedMotion } from "../../platform/motion.ts"

export const Motion = Schema.Literals([
  "pop",
  "wobble",
  "spin",
  "glow",
  "frost",
  "pour",
  "land",
  "flash",
  "snap",
  "nope",
  "hop",
  "ripple",
  "wiggle",
  "billow",
  "zip",
  "rise",
  "glide"
])
export type Motion = typeof Motion.Type

const Keyframes: Readonly<Record<Motion, ReadonlyArray<Keyframe>>> = {
  pop: [
    { transform: "scale(0.55)", opacity: 0.4 },
    { transform: "scale(1.16)", opacity: 1, offset: 0.55 },
    { transform: "scale(0.95)", offset: 0.8 },
    { transform: "scale(1)" }
  ],
  wobble: [
    { transform: "rotate(0)" },
    { transform: "rotate(-9deg) scale(1.04)", offset: 0.2 },
    { transform: "rotate(7deg)", offset: 0.45 },
    { transform: "rotate(-4deg)", offset: 0.7 },
    { transform: "rotate(0)" }
  ],
  spin: [
    { transform: "rotate(0) scale(1)" },
    { transform: "rotate(400deg) scale(1.04)", offset: 0.45 },
    { transform: "rotate(720deg) scale(1)" }
  ],
  glow: [
    { filter: "brightness(1) saturate(1)" },
    { filter: "brightness(1.18) saturate(1.35)", offset: 0.35 },
    { filter: "brightness(1) saturate(1)" }
  ],
  frost: [
    { filter: "brightness(1) hue-rotate(0deg)" },
    { filter: "brightness(1.22) hue-rotate(-12deg)", offset: 0.35 },
    { filter: "brightness(1) hue-rotate(0deg)" }
  ],
  pour: [
    { transform: "translateY(-40%) scale(0.4)", opacity: 0 },
    { transform: "translateY(6%) scale(1.08)", opacity: 1, offset: 0.6 },
    { transform: "translateY(0) scale(1)" }
  ],
  flash: [{ opacity: 0 }, { opacity: 0.95, offset: 0.25 }, { opacity: 0 }],
  land: [
    { transform: "translateY(-24px) scale(0.7)", opacity: 0 },
    { transform: "translateY(4px) scale(1.1)", opacity: 1, offset: 0.6 },
    { transform: "translateY(0) scale(1)" }
  ],
  snap: [
    { transform: "translateY(-38%) scale(0.6) rotate(-14deg)", opacity: 0 },
    { transform: "translateY(6%) scale(1.14) rotate(4deg)", opacity: 1, offset: 0.6 },
    { transform: "translateY(0) scale(0.96)", offset: 0.82 },
    { transform: "translateY(0) scale(1)" }
  ],
  nope: [
    { transform: "translateX(0)" },
    { transform: "translateX(-14%) rotate(-8deg)", offset: 0.2 },
    { transform: "translateX(12%) rotate(7deg)", offset: 0.4 },
    { transform: "translateX(-8%) rotate(-4deg)", offset: 0.6 },
    { transform: "translateX(5%)", offset: 0.8 },
    { transform: "translateX(0)" }
  ],
  hop: [
    { transform: "translateY(0) scale(1)", filter: "brightness(1)" },
    { transform: "translateY(-22%) scale(1.12)", filter: "brightness(1.25)", offset: 0.35 },
    { transform: "translateY(0) scale(1)", filter: "brightness(1)" }
  ],
  ripple: [
    { transform: "translateY(0) skewX(0)" },
    { transform: "translateY(-14%) skewX(-6deg)", offset: 0.3 },
    { transform: "translateY(8%) skewX(4deg)", offset: 0.6 },
    { transform: "translateY(0) skewX(0)" }
  ],
  wiggle: [
    { transform: "rotate(0) scale(1)" },
    { transform: "rotate(-3deg) scale(0.97)", offset: 0.15 },
    { transform: "rotate(3deg) scale(1.02)", offset: 0.35 },
    { transform: "rotate(-2deg) scale(0.98)", offset: 0.55 },
    { transform: "rotate(1.5deg)", offset: 0.75 },
    { transform: "rotate(0) scale(1)" }
  ],
  billow: [
    { transform: "perspective(900px) rotateX(0) skewY(0) scale(1)" },
    { transform: "perspective(900px) rotateX(10deg) skewY(-1.5deg) scale(1.02)", offset: 0.25 },
    { transform: "perspective(900px) rotateX(-7deg) skewY(1.2deg) scale(1.01)", offset: 0.5 },
    { transform: "perspective(900px) rotateX(4deg) skewY(-0.6deg)", offset: 0.75 },
    { transform: "perspective(900px) rotateX(0) skewY(0) scale(1)" }
  ],
  zip: [{ strokeDashoffset: "8" }, { strokeDashoffset: "0" }],
  rise: [
    { transform: "translateY(24px) scale(0.92)", opacity: 0 },
    { transform: "translateY(-4px) scale(1.02)", opacity: 1, offset: 0.65 },
    { transform: "translateY(0) scale(1)", opacity: 1 }
  ],
  glide: [
    { left: "0%", opacity: 0 },
    { opacity: 1, offset: 0.08 },
    { opacity: 1, offset: 0.92 },
    { left: "100%", opacity: 0 }
  ]
}

const Durations: Readonly<Record<Motion, number>> = {
  pop: 460,
  wobble: 520,
  spin: AppConfig.colorWheel.spinMs,
  glow: 900,
  frost: 900,
  pour: 520,
  land: 420,
  flash: 1100,
  snap: 420,
  nope: 480,
  hop: 380,
  ripple: 620,
  wiggle: 560,
  billow: 2200,
  zip: 700,
  rise: 520,
  glide: 1000
}

const easingOf = (motion: Motion): string =>
  motion === "spin" ? "cubic-bezier(0.2, 0.7, 0.2, 1)" : motion === "glide" || motion === "zip" ? "linear" : "ease-out"

const Animate = Mount.make(
  "Animate",
  { args: { motion: Motion, delay: Schema.Number, duration: Schema.NullOr(Schema.Number) } },
  (node: Element, { motion, delay, duration }) =>
    Effect.sync(() => {
      if (!reducedMotion() && typeof node.animate === "function") {
        node.animate([...Keyframes[motion]], {
          duration: duration ?? Durations[motion],
          delay,
          easing: easingOf(motion),
          fill: motion === "zip" ? "backwards" : "none"
        })
      }
    }).pipe(Effect.as(Component.noop))
)

export const animate = (motion: Motion, delay = 0, duration: number | null = null) =>
  Animate({ motion, delay, duration })
