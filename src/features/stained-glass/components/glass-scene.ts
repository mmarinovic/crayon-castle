import { Canvas } from "@effect/ui/html"
import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { GlassColors, GlassTexture } from "../../../constants/stained-glass.ts"
import { centroid } from "../../../engine/stained-glass.ts"
import {
  archOutline,
  config,
  floorLines,
  glassOf,
  glowOf,
  lightOf,
  patchOf,
  pointsOf,
  skyColors,
  skyStars,
  sunAt,
  toScene,
  wallBricks,
  windowBox
} from "../../../board/glass-geometry.ts"
import { StainedGlassMessage } from "../stained-glass-message.ts"
import type { Sparkle, StainedGlassMessage as Message } from "../stained-glass-message.ts"
import { starPolygon } from "../../../engine/geometry.ts"
import type { Point, Polygon } from "../../../engine/geometry.ts"

export interface GlassSceneOptions {
  readonly panes: ReadonlyArray<Polygon>
  readonly fills: ReadonlyArray<string | null>
  readonly sun: number
  readonly night: boolean
  readonly lead: { readonly a: Point; readonly b: Point } | null
  readonly sparkle: Sparkle | null
  readonly shine: number
  readonly dragging: boolean
  readonly label: string
}

const { width, height } = config.scene
const floorY = config.light.floorY
const arch = archOutline.map(toScene)
const archPoints = pointsOf(arch)
const windowTransform = `translate(${windowBox.x} ${windowBox.y})`

const Defs = (h: Html.H<Message>, sky: readonly [string, string]) =>
  h.defs.children(
    h.clipPath.attr("id", "sg-arch").children(h.polygon.attr("points", archPoints)),
    h.clipPath
      .attr("id", "sg-floor")
      .children(h.rect.attrs({ x: "0", y: String(floorY), width: String(width), height: String(height - floorY) })),
    h.clipPath
      .attr("id", "sg-sky")
      .children(h.rect.attrs({ x: "16", y: "14", width: String(width - 32), height: "166", rx: "34" })),
    h.pattern
      .attrs({ id: "sg-texture", width: "160", height: "160", patternUnits: "userSpaceOnUse" })
      .children(h.image.attrs({ href: GlassTexture, width: "160", height: "160" })),
    h.linearGradient
      .attrs({ id: "sg-sky-fill", x1: "0", y1: "0", x2: "0", y2: "1" })
      .children(
        h.stop.attrs({ offset: "0", "stop-color": sky[1] }),
        h.stop.attrs({ offset: "1", "stop-color": sky[0] })
      ),
    h.linearGradient
      .attrs({ id: "sg-shine", x1: "0", y1: "0", x2: "1", y2: "0" })
      .children(
        h.stop.attrs({ offset: "0.35", "stop-color": GlassColors.white, "stop-opacity": "0" }),
        h.stop.attrs({ offset: "0.5", "stop-color": GlassColors.white, "stop-opacity": "0.75" }),
        h.stop.attrs({ offset: "0.65", "stop-color": GlassColors.white, "stop-opacity": "0" })
      ),
    h.radialGradient
      .attrs({ id: "sg-glow", cx: "0.5", cy: "0.5", r: "0.5" })
      .children(
        h.stop.attrs({ offset: "0", "stop-color": GlassColors.halo, "stop-opacity": "0.9" }),
        h.stop.attrs({ offset: "1", "stop-color": GlassColors.halo, "stop-opacity": "0" })
      )
  )

const Wall = (h: Html.H<Message>, night: boolean) =>
  h.g.children(
    h.rect.attrs({
      x: "0",
      y: "0",
      width: String(width),
      height: String(floorY),
      fill: night ? GlassColors.wallNight : GlassColors.stone
    }),
    h.g
      .attrs({
        fill: "none",
        stroke: night ? GlassColors.wallNightDark : GlassColors.stoneLine,
        "stroke-width": "3",
        opacity: "0.55"
      })
      .children(
        wallBricks.map((brick) =>
          h.rect.key(`${brick.x}-${brick.y}`).attrs({
            x: String(brick.x + 3),
            y: String(brick.y + 3),
            width: String(brick.width - 6),
            height: String(brick.height - 6),
            rx: "10"
          })
        )
      ),
    h.rect.attrs({
      x: "0",
      y: String(floorY),
      width: String(width),
      height: String(height - floorY),
      fill: night ? GlassColors.floorNight : GlassColors.floor
    }),
    h.g.attrs({ stroke: GlassColors.floorLine, "stroke-width": "3", opacity: "0.6" }).children(
      floorLines().map(([from, to], index) =>
        h.line.key(String(index)).attrs({
          x1: String(from.x),
          y1: String(from.y),
          x2: String(to.x),
          y2: String(to.y)
        })
      )
    ),
    h.rect.attrs({
      x: "0",
      y: String(floorY - 10),
      width: String(width),
      height: "14",
      fill: night ? GlassColors.wallNightDark : GlassColors.stoneDark
    })
  )

const SunFace = (h: Html.H<Message>) =>
  h.g.children(
    h.circle.attrs({ r: "96", fill: "url(#sg-glow)" }),
    h.g.attrs({ stroke: GlassColors.sunRim, "stroke-width": "9", "stroke-linecap": "round" }).children(
      Array.from({ length: 12 }, (_, index) => {
        const angle = (Math.PI * index) / 6
        return h.line.key(String(index)).attrs({
          x1: String(Math.cos(angle) * 56),
          y1: String(Math.sin(angle) * 56),
          x2: String(Math.cos(angle) * 72),
          y2: String(Math.sin(angle) * 72)
        })
      })
    ),
    h.circle.attrs({
      r: String(config.sunRadius),
      fill: GlassColors.sun,
      stroke: GlassColors.sunRim,
      "stroke-width": "6"
    }),
    h.circle.attrs({ cx: "-14", cy: "-6", r: "5", fill: Ink }),
    h.circle.attrs({ cx: "14", cy: "-6", r: "5", fill: Ink }),
    h.path.attrs({
      d: "M-16 10Q0 26 16 10",
      fill: "none",
      stroke: Ink,
      "stroke-width": "5",
      "stroke-linecap": "round"
    }),
    h.circle.attrs({ cx: "-25", cy: "8", r: "6", fill: GlassColors.cheek, opacity: "0.7" }),
    h.circle.attrs({ cx: "25", cy: "8", r: "6", fill: GlassColors.cheek, opacity: "0.7" })
  )

const MoonFace = (h: Html.H<Message>) => {
  const r = config.sunRadius
  return h.g.children(
    h.circle.attrs({ r: "90", fill: "url(#sg-glow)", opacity: "0.6" }),
    h.path.attrs({
      d: `M0 ${-r}A${r} ${r} 0 1 0 0 ${r}A${r * 0.62} ${r} 0 1 1 0 ${-r}Z`,
      fill: GlassColors.moon,
      stroke: GlassColors.moonShade,
      "stroke-width": "5",
      transform: "translate(12 0) rotate(-18)"
    }),
    h.path.attrs({
      d: "M-22 -4q6 6 12 0",
      fill: "none",
      stroke: Ink,
      "stroke-width": "4",
      "stroke-linecap": "round"
    }),
    h.circle.attrs({ cx: "-24", cy: "12", r: "5", fill: GlassColors.cheek, opacity: "0.6" })
  )
}

const Sky = (h: Html.H<Message>, sun: number, night: boolean) => {
  const spot = sunAt(sun)
  const track = Array.from({ length: 25 }, (_, index) => sunAt(index / 24))
  return h.g.children(
    h.rect.attrs({
      x: "16",
      y: "14",
      width: String(width - 32),
      height: "166",
      rx: "34",
      fill: "url(#sg-sky-fill)"
    }),
    h.g.attr("clip-path", "url(#sg-sky)").children(
      night
        ? skyStars.map((star, index) =>
            h.polygon.key(String(index)).attrs({
              points: pointsOf(starPolygon(star, 9, 4)),
              fill: GlassColors.star,
              opacity: index % 2 === 0 ? "0.95" : "0.6"
            })
          )
        : [
            h.g
              .key("cloud-a")
              .attrs({ fill: GlassColors.white, opacity: "0.85" })
              .children(
                h.ellipse.attrs({ cx: "170", cy: "140", rx: "60", ry: "22" }),
                h.ellipse.attrs({ cx: "200", cy: "124", rx: "36", ry: "24" })
              ),
            h.g
              .key("cloud-b")
              .attrs({ fill: GlassColors.white, opacity: "0.75" })
              .children(
                h.ellipse.attrs({ cx: "620", cy: "56", rx: "54", ry: "18" }),
                h.ellipse.attrs({ cx: "596", cy: "44", rx: "30", ry: "20" })
              )
          ],
      h.polyline.attrs({
        points: pointsOf(track),
        fill: "none",
        stroke: GlassColors.track,
        "stroke-width": "5",
        "stroke-dasharray": "2 16",
        "stroke-linecap": "round"
      })
    ),
    h.rect.attrs({
      x: "16",
      y: "14",
      width: String(width - 32),
      height: "166",
      rx: "34",
      fill: "none",
      stroke: Ink,
      "stroke-width": "6"
    }),
    h.g
      .class("cursor-grab")
      .attr("transform", `translate(${spot.x.toFixed(1)} ${spot.y.toFixed(1)})`)
      .children(night ? MoonFace(h) : SunFace(h))
  )
}

const Patches = (h: Html.H<Message>, options: GlassSceneOptions) =>
  h.g.attr("clip-path", "url(#sg-floor)").children(
    h.g
      .style({
        opacity: String(options.night ? config.patchOpacity.night : config.patchOpacity.day),
        mixBlendMode: "screen",
        filter: "blur(5px)"
      })
      .children(
        options.panes.map((pane, index) =>
          h.polygon.key(String(index)).attrs({
            points: pointsOf(patchOf(pane, options.sun)),
            fill: lightOf(options.fills[index] ?? null)
          })
        )
      )
  )

const Glass = (h: Html.H<Message>, options: GlassSceneOptions) =>
  h.g.attr("clip-path", "url(#sg-arch)").children(
    h.g.attr("transform", windowTransform).children(
      options.panes.map((pane, index) =>
        h.polygon
          .key(String(index))
          .class("transition-[fill] duration-300 motion-reduce:transition-none")
          .attr("points", pointsOf(pane))
          .style({ fill: glassOf(options.fills[index] ?? null, options.night) })
      )
    ),
    h.rect
      .attrs({
        x: String(windowBox.x),
        y: String(windowBox.y),
        width: String(windowBox.width),
        height: String(windowBox.height),
        fill: "url(#sg-texture)"
      })
      .style({ mixBlendMode: "soft-light", opacity: "0.7" }),
    h.rect
      .attrs({
        x: String(windowBox.x),
        y: String(windowBox.y),
        width: String(windowBox.width),
        height: String(windowBox.height),
        fill: options.night ? GlassColors.dim : GlassColors.sunGlow
      })
      .style({
        mixBlendMode: options.night ? "multiply" : "screen",
        opacity: String(options.night ? 0.35 : glowOf(options.sun, options.night))
      }),
    options.shine > 0 &&
      h.rect
        .key(`shine-${options.shine}`)
        .class("[transform-box:fill-box] opacity-0 motion-safe:animate-reveal-shine motion-safe:opacity-100")
        .attrs({
          x: String(windowBox.x - windowBox.width / 2),
          y: String(windowBox.y),
          width: String(windowBox.width * 2),
          height: String(windowBox.height),
          fill: "url(#sg-shine)"
        })
  )

const Leads = (h: Html.H<Message>, panes: ReadonlyArray<Polygon>) =>
  h.g
    .attr("transform", windowTransform)
    .children(
      h.g
        .attrs({ fill: "none", stroke: GlassColors.lead, "stroke-width": "9", "stroke-linejoin": "round" })
        .children(panes.map((pane, index) => h.polygon.key(String(index)).attr("points", pointsOf(pane)))),
      h.g
        .attrs({ fill: "none", stroke: GlassColors.leadShine, "stroke-width": "2.5", "stroke-linejoin": "round" })
        .children(panes.map((pane, index) => h.polygon.key(String(index)).attr("points", pointsOf(pane))))
    )

const Frame = (h: Html.H<Message>, night: boolean) =>
  h.g.children(
    h.polygon.attrs({
      points: archPoints,
      fill: "none",
      stroke: night ? GlassColors.wallNightDark : GlassColors.frameDark,
      "stroke-width": "46",
      "stroke-linejoin": "round"
    }),
    h.polygon.attrs({
      points: archPoints,
      fill: "none",
      stroke: night ? GlassColors.wallNight : GlassColors.frame,
      "stroke-width": "34",
      "stroke-linejoin": "round"
    }),
    h.rect.attrs({
      x: String(windowBox.x - 44),
      y: String(windowBox.y + windowBox.height - 2),
      width: String(windowBox.width + 88),
      height: "26",
      rx: "8",
      fill: night ? GlassColors.wallNight : GlassColors.frame,
      stroke: Ink,
      "stroke-width": "4"
    })
  )

const Lead = (h: Html.H<Message>, lead: { readonly a: Point; readonly b: Point }) => {
  const a = toScene(lead.a)
  const b = toScene(lead.b)
  return h.g.children(
    h.line.attrs({
      x1: String(a.x),
      y1: String(a.y),
      x2: String(b.x),
      y2: String(b.y),
      stroke: GlassColors.lead,
      "stroke-width": "10",
      "stroke-linecap": "round",
      "stroke-dasharray": "2 18"
    }),
    h.circle.attrs({
      cx: String(a.x),
      cy: String(a.y),
      r: "12",
      fill: GlassColors.sun,
      stroke: Ink,
      "stroke-width": "4"
    }),
    h.circle.attrs({
      cx: String(b.x),
      cy: String(b.y),
      r: "16",
      fill: GlassColors.sun,
      stroke: Ink,
      "stroke-width": "4"
    })
  )
}

const SparkleStar = (h: Html.H<Message>, pane: Polygon, key: number) => {
  const middle = toScene(centroid(pane))
  return h.g
    .key(`sparkle-${key}`)
    .attr("transform", `translate(${middle.x.toFixed(1)} ${middle.y.toFixed(1)})`)
    .attr("pointer-events", "none")
    .children(
      h.polygon.class("[transform-box:fill-box] origin-center opacity-0 motion-safe:animate-reveal-star").attrs({
        points: pointsOf(starPolygon({ x: 0, y: 0 }, 34, 13, 4)),
        fill: GlassColors.white,
        stroke: Ink,
        "stroke-width": "3",
        "stroke-linejoin": "round"
      })
    )
}

export const GlassScene = (h: Html.H<Message>, options: GlassSceneOptions) => {
  const sky = skyColors(options.sun, options.night)
  const sparklePane = options.sparkle === null ? undefined : options.panes[options.sparkle.pane]
  return h.div
    .class("relative w-[min(100cqw-8px,(100cqh-8px)*0.7273)] aspect-[8/11] max-w-full")
    .attr("data-board", "")
    .children(
      h.svg
        .class(
          "absolute inset-0 size-full border-3 border-ink rounded-4xl bg-white shadow-hard-6 select-none overflow-hidden"
        )
        .attrs({ viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": options.label })
        .children(
          Defs(h, sky),
          Wall(h, options.night),
          Sky(h, options.sun, options.night),
          Patches(h, options),
          Frame(h, options.night),
          Glass(h, options),
          Leads(h, options.panes),
          h.polygon.attrs({
            points: archPoints,
            fill: "none",
            stroke: Ink,
            "stroke-width": "6",
            "stroke-linejoin": "round"
          }),
          options.lead !== null && Lead(h, options.lead),
          sparklePane !== undefined && options.sparkle !== null && SparkleStar(h, sparklePane, options.sparkle.key)
        ),
      Canvas.view(h, {
        width,
        height,
        shapes: [],
        onPointerDown: ({ x, y }) => StainedGlassMessage.PressedScene({ x, y }),
        onPointerMove: ({ x, y }) => (options.dragging ? StainedGlassMessage.MovedPointer({ x, y }) : undefined),
        onPointerUp: StainedGlassMessage.ReleasedScene()
      })
        .class("absolute inset-0 rounded-4xl cursor-pointer touch-none")
        .style({ width: "100%", height: "100%" })
        .attr("aria-hidden", "true")
    )
}
