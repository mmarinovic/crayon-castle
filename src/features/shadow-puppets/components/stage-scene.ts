import type { Html } from "@effect/ui/html"
import { LampGlow, StageColors as C } from "../../../constants/shadow-puppets.ts"
import type { PuppetLook } from "../../../constants/shadow-puppets.ts"
import { castShadow, lampPoint, puppetPoint } from "../../../engine/shadow-puppets.ts"
import type { Lamp, Pose, Stage } from "../../../engine/shadow-puppets.ts"
import type { Point } from "../../../engine/geometry.ts"
import { BrandMint, BrandPink, BrandSun, Ink } from "../../../constants/brand.ts"
import { Black, White } from "../../../constants/basic-colors.ts"

export interface SceneLamp {
  readonly lamp: Lamp
  readonly light: number
}

export interface SceneOptions {
  readonly layout: "wide" | "tall"
  readonly stage: Stage
  readonly lamps: ReadonlyArray<SceneLamp>
  readonly pose: Pose
  readonly look: PuppetLook
  readonly parts: ReadonlyArray<ReadonlyArray<Point>>
  readonly scale: number
  readonly target: ReadonlyArray<ReadonlyArray<Point>> | null
  readonly goal: { readonly y: number; readonly kind: "giant" | "tiny" } | null
  readonly ghostLamp: Lamp | null
  readonly ghostPose: Pose | null
  readonly mark: { readonly at: Point; readonly done: boolean } | null
  readonly grabbedLamp: number | null
  readonly glowLamp: boolean
  readonly glowPuppet: boolean
  readonly label: string
}

const pathOf = (points: ReadonlyArray<Point>): string =>
  points.length === 0 ? "" : `M${points.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join("L")}Z`

const puppetPaths = (stage: Stage, pose: Pose, parts: ReadonlyArray<ReadonlyArray<Point>>): ReadonlyArray<string> =>
  parts.map((part) => pathOf(part.map((point) => puppetPoint(stage, pose, point))))

const glowOf = (light: number): string => LampGlow[light] ?? LampGlow[0] ?? White

const star = (x: number, y: number, r: number): string => {
  const points = Array.from({ length: 10 }, (_, index) => {
    const angle = (Math.PI / 5) * index - Math.PI / 2
    const radius = index % 2 === 0 ? r : r * 0.45
    return `${(x + Math.cos(angle) * radius).toFixed(1)} ${(y + Math.sin(angle) * radius).toFixed(1)}`
  })
  return `M${points.join("L")}Z`
}

const Defs = <M>(h: Html.H<M>, options: SceneOptions, shadows: ReadonlyArray<ReadonlyArray<string>>) => {
  const { stage, layout } = options
  return h.defs.children(
    h.clipPath
      .attrs({ id: `sp-${layout}-clip` })
      .children(h.rect.attrs({ x: "0", y: "0", width: String(stage.width), height: String(stage.height), rx: "22" })),
    options.lamps.map((entry, index) => {
      const at = lampPoint(stage, entry.lamp)
      const color = glowOf(entry.light)
      return h.radialGradient
        .key(`light-${index}`)
        .attrs({
          id: `sp-${layout}-light-${index}`,
          gradientUnits: "userSpaceOnUse",
          cx: at.x.toFixed(1),
          cy: at.y.toFixed(1),
          r: String(Math.round(stage.width * 1.05))
        })
        .children(
          h.stop.attrs({ offset: "0", "stop-color": color, "stop-opacity": "1" }),
          h.stop.attrs({ offset: "0.55", "stop-color": color, "stop-opacity": "0.9" }),
          h.stop.attrs({ offset: "1", "stop-color": color, "stop-opacity": "0.62" })
        )
    }),
    options.lamps.map((_, index) =>
      h.mask
        .key(`mask-${index}`)
        .attrs({
          id: `sp-${layout}-shadow-${index}`,
          maskUnits: "userSpaceOnUse",
          x: "0",
          y: "0",
          width: String(stage.width),
          height: String(stage.height)
        })
        .children(
          h.rect.attrs({ x: "0", y: "0", width: String(stage.width), height: String(stage.height), fill: White }),
          (shadows[index] ?? []).map((d, part) => h.path.key(`part-${part}`).attrs({ d, fill: Black }))
        )
    )
  )
}

const Curtains = <M>(h: Html.H<M>, stage: Stage) => {
  const w = stage.width
  const side = Math.round(w * 0.075)
  const drape = (left: boolean) => {
    const x0 = left ? 0 : w
    const dir = left ? 1 : -1
    return h.path.attrs({
      d: `M${x0} 0 H${x0 + dir * side * 1.2} C${x0 + dir * side * 0.7} ${stage.height * 0.35} ${x0 + dir * side * 1.1} ${stage.height * 0.7} ${x0 + dir * side * 0.55} ${stage.height} H${x0} Z`,
      fill: C.curtain,
      stroke: Ink,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    })
  }
  const folds = (left: boolean) => {
    const x0 = left ? side * 0.35 : w - side * 0.35
    return h.path.attrs({
      d: `M${x0} 40 C${x0 + (left ? 8 : -8)} ${stage.height * 0.4} ${x0 - (left ? 6 : -6)} ${stage.height * 0.7} ${x0} ${stage.height - 10}`,
      fill: "none",
      stroke: C.curtainFold,
      "stroke-width": "6",
      "stroke-linecap": "round",
      opacity: "0.8"
    })
  }
  const scallops = Math.max(6, Math.round(w / 90))
  const span = w / scallops
  const valance = `M0 0 H${w} V34 ${Array.from({ length: scallops }, (_, index) => {
    const x = w - index * span
    return `Q${(x - span / 2).toFixed(1)} 70 ${(x - span).toFixed(1)} 34`
  }).join(" ")} Z`
  return h.g.attr("aria-hidden", "true").children(
    drape(true),
    drape(false),
    folds(true),
    folds(false),
    h.path.attrs({ d: valance, fill: C.curtainDark, stroke: Ink, "stroke-width": "5", "stroke-linejoin": "round" }),
    h.rect.attrs({
      x: "0",
      y: "0",
      width: String(w),
      height: "20",
      fill: C.valance,
      stroke: Ink,
      "stroke-width": "5"
    })
  )
}

const Floor = <M>(h: Html.H<M>, stage: Stage) => {
  const planks = 6
  const depth = stage.height - stage.wallBase
  return h.g.children(
    h.rect
      .style({ mixBlendMode: "multiply" })
      .attrs({ x: "0", y: String(stage.wallBase), width: String(stage.width), height: String(depth), fill: C.floor }),
    Array.from({ length: planks }, (_, index) =>
      h.path
        .key(`plank-${index}`)
        .style({ mixBlendMode: "multiply" })
        .attrs({
          d: `M0 ${(stage.wallBase + ((index + 1) * depth) / (planks + 1)).toFixed(1)} H${stage.width}`,
          stroke: C.floorLine,
          "stroke-width": "3"
        })
    ),
    h.path.attrs({ d: `M0 ${stage.wallBase} H${stage.width}`, stroke: Ink, "stroke-width": "4", opacity: "0.55" })
  )
}

const PuppetView = <M>(
  h: Html.H<M>,
  stage: Stage,
  pose: Pose,
  look: PuppetLook,
  parts: ReadonlyArray<ReadonlyArray<Point>>,
  scale: number,
  glow: boolean
) => {
  const paths = puppetPaths(stage, pose, parts)
  const eye = puppetPoint(stage, pose, { x: look.eye.x * scale, y: look.eye.y * scale })
  const feet = puppetPoint(stage, pose, { x: 0, y: 0 })
  return h.g.attr("data-puppet", "true").children(
    h.ellipse.attrs({
      cx: feet.x.toFixed(1),
      cy: (feet.y + 4).toFixed(1),
      rx: String(46 * scale),
      ry: String(9 * scale),
      fill: Ink,
      opacity: "0.3"
    }),
    glow &&
      h.g
        .class("motion-safe:animate-pulse")
        .children(
          paths.map((d, index) =>
            h.path
              .key(`glow-${index}`)
              .attrs({ d, fill: "none", stroke: C.goal, "stroke-width": "22", "stroke-linejoin": "round" })
          )
        ),
    paths.map((d, index) =>
      h.path
        .key(`edge-${index}`)
        .attrs({ d, fill: look.trim, stroke: Ink, "stroke-width": "9", "stroke-linejoin": "round" })
    ),
    paths.map((d, index) => h.path.key(`body-${index}`).attrs({ d, fill: look.color })),
    h.circle.attrs({ cx: eye.x.toFixed(1), cy: eye.y.toFixed(1), r: String(5 * scale), fill: Ink }),
    h.circle.attrs({
      cx: (eye.x + 1.5 * scale).toFixed(1),
      cy: (eye.y - 1.5 * scale).toFixed(1),
      r: String(1.6 * scale),
      fill: White
    }),
    h.circle.attrs({
      cx: (eye.x + 9 * scale).toFixed(1),
      cy: (eye.y + 9 * scale).toFixed(1),
      r: String(4.5 * scale),
      fill: BrandPink,
      opacity: "0.55"
    })
  )
}

const LampView = <M>(h: Html.H<M>, stage: Stage, entry: SceneLamp, index: number, grabbed: boolean, glow: boolean) => {
  const at = lampPoint(stage, entry.lamp)
  const base = stage.wallBase + stage.lampDepth
  const color = glowOf(entry.light)
  return h.g
    .key(`lamp-${index}`)
    .attr("data-lamp", String(index))
    .children(
      h.path.attrs({
        d: `M${at.x.toFixed(1)} ${at.y.toFixed(1)} V${base}`,
        stroke: Ink,
        "stroke-width": "12",
        "stroke-linecap": "round"
      }),
      h.path.attrs({
        d: `M${at.x.toFixed(1)} ${at.y.toFixed(1)} V${base}`,
        stroke: C.pole,
        "stroke-width": "6",
        "stroke-linecap": "round"
      }),
      h.ellipse.attrs({ cx: at.x.toFixed(1), cy: String(base), rx: "34", ry: "9", fill: Ink }),
      h.circle.attrs({
        cx: at.x.toFixed(1),
        cy: at.y.toFixed(1),
        r: grabbed ? "74" : "60",
        fill: color,
        opacity: "0.35"
      }),
      glow &&
        h.circle
          .class("motion-safe:animate-ping")
          .style({ transformOrigin: `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`, transformBox: "view-box" })
          .attrs({
            cx: at.x.toFixed(1),
            cy: at.y.toFixed(1),
            r: "44",
            fill: "none",
            stroke: C.goal,
            "stroke-width": "8"
          }),
      h.circle.attrs({
        cx: at.x.toFixed(1),
        cy: at.y.toFixed(1),
        r: "36",
        fill: color,
        stroke: Ink,
        "stroke-width": "6"
      }),
      h.circle.attrs({
        cx: (at.x - 10).toFixed(1),
        cy: (at.y - 10).toFixed(1),
        r: "10",
        fill: White,
        opacity: "0.75"
      }),
      h.path.attrs({
        d: `M${(at.x - 22).toFixed(1)} ${(at.y - 30).toFixed(1)} h44 l-6 -14 h-32 z`,
        fill: BrandSun,
        stroke: Ink,
        "stroke-width": "5",
        "stroke-linejoin": "round"
      })
    )
}

export const StageScene = <M>(h: Html.H<M>, options: SceneOptions) => {
  const { stage, layout } = options
  const shadows = options.lamps.map((entry) =>
    options.parts.map((part) => pathOf(castShadow(stage, entry.lamp, options.pose, part)))
  )
  return h.svg
    .class("block size-full touch-none select-none")
    .attrs({
      viewBox: `0 0 ${stage.width} ${stage.height}`,
      role: "img",
      "aria-label": options.label,
      preserveAspectRatio: "xMidYMid meet"
    })
    .children(
      Defs(h, options, shadows),
      h.g.attr("clip-path", `url(#sp-${layout}-clip)`).children(
        h.g.style({ isolation: "isolate" }).children(
          h.rect.attrs({ x: "0", y: "0", width: String(stage.width), height: String(stage.height), fill: C.ambient }),
          options.lamps.map((_, index) =>
            h.rect
              .key(`lit-${index}`)
              .style({ mixBlendMode: "screen" })
              .attrs({
                x: "0",
                y: "0",
                width: String(stage.width),
                height: String(stage.height),
                fill: `url(#sp-${layout}-light-${index})`,
                mask: `url(#sp-${layout}-shadow-${index})`
              })
          ),
          Floor(h, stage)
        ),
        options.goal !== null &&
          h.g.key(`goal-${options.goal.kind}`).children(
            h.path.attrs({
              d: `M${stage.width * 0.1} ${options.goal.y.toFixed(1)} H${stage.width * 0.9}`,
              stroke: C.goal,
              "stroke-width": "7",
              "stroke-dasharray": "4 18",
              "stroke-linecap": "round"
            }),
            options.goal.kind === "giant"
              ? [0.12, 0.88].map((at) =>
                  h.path
                    .key(`star-${at}`)
                    .class("motion-safe:animate-pulse")
                    .attrs({
                      d: star(stage.width * at, options.goal?.y ?? 0, 30),
                      fill: C.goal,
                      stroke: Ink,
                      "stroke-width": "4",
                      "stroke-linejoin": "round"
                    })
                )
              : [0.12, 0.88].map((at) =>
                  h.path
                    .key(`arrow-${at}`)
                    .class("motion-safe:animate-bounce")
                    .attrs({
                      d: `M${stage.width * at - 18} ${(options.goal?.y ?? 0) - 40} h36 l-18 26 z`,
                      fill: C.goal,
                      stroke: Ink,
                      "stroke-width": "4",
                      "stroke-linejoin": "round"
                    })
                )
          ),
        options.target !== null &&
          h.g.key("target").children(
            options.target.map((part, index) =>
              h.path.key(`target-${index}`).attrs({ d: pathOf(part), fill: C.target, "fill-opacity": "0.12" })
            ),
            options.target.map((part, index) =>
              h.path.key(`target-line-${index}`).attrs({
                d: pathOf(part),
                fill: "none",
                stroke: C.target,
                "stroke-width": "6",
                "stroke-dasharray": "3 13",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
              })
            )
          ),
        options.mark !== null &&
          h.g
            .key(`mark-${options.mark.done}`)
            .class("motion-safe:animate-swirl")
            .children(
              h.circle.attrs({
                cx: options.mark.at.x.toFixed(1),
                cy: options.mark.at.y.toFixed(1),
                r: "34",
                fill: White,
                stroke: Ink,
                "stroke-width": "5"
              }),
              options.mark.done
                ? h.path.attrs({
                    d: `M${options.mark.at.x - 15} ${options.mark.at.y} l10 11 l20 -22`,
                    fill: "none",
                    stroke: BrandMint,
                    "stroke-width": "8",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round"
                  })
                : h.svgText
                    .attrs({
                      x: options.mark.at.x.toFixed(1),
                      y: (options.mark.at.y + 14).toFixed(1),
                      "text-anchor": "middle",
                      "font-size": "42",
                      "font-weight": "800",
                      fill: Ink
                    })
                    .children("?")
            ),
        options.ghostPose !== null &&
          h.g
            .key("ghost-pose")
            .class("motion-safe:animate-pulse")
            .children(
              puppetPaths(stage, options.ghostPose, options.parts).map((d, index) =>
                h.path.key(`ghost-${index}`).attrs({
                  d,
                  fill: C.goal,
                  "fill-opacity": "0.45",
                  stroke: Ink,
                  "stroke-width": "4",
                  "stroke-dasharray": "6 8"
                })
              )
            ),
        options.ghostLamp !== null &&
          (() => {
            const at = lampPoint(stage, options.ghostLamp)
            return h.g
              .key("ghost-lamp")
              .class("motion-safe:animate-pulse")
              .children(
                h.circle.attrs({ cx: at.x.toFixed(1), cy: at.y.toFixed(1), r: "52", fill: C.goal, opacity: "0.35" }),
                h.circle.attrs({
                  cx: at.x.toFixed(1),
                  cy: at.y.toFixed(1),
                  r: "36",
                  fill: "none",
                  stroke: White,
                  "stroke-width": "6",
                  "stroke-dasharray": "8 8"
                })
              )
          })(),
        PuppetView(h, stage, options.pose, options.look, options.parts, options.scale, options.glowPuppet),
        options.lamps.map((entry, index) =>
          LampView(h, stage, entry, index, options.grabbedLamp === index, options.glowLamp && index === 0)
        )
      ),
      Curtains(h, stage),
      h.rect.attrs({
        x: "2.5",
        y: "2.5",
        width: String(stage.width - 5),
        height: String(stage.height - 5),
        rx: "22",
        fill: "none",
        stroke: Ink,
        "stroke-width": "5"
      })
    )
}
