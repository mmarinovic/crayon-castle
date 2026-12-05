import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { MoodFaces, StageLight } from "../../../constants/mood-stage.ts"
import type { MoodId, StageColors, StageLayer } from "../../../constants/mood-stage.ts"
import { composeStage, tappable } from "../../../engine/mood-stage.ts"
import type { Harmony, StageLook } from "../../../engine/mood-stage.ts"

const ink = StageLight.ink

export const StageView = <M>(
  h: Html.H<M>,
  options: {
    readonly look: StageLook
    readonly id: string
    readonly label: string
    readonly onTap?: (key: string) => M
  }
) => {
  const scene = composeStage(options.look, AppConfig.moodStage.depthMix)
  const onTap = options.onTap
  const shape = (item: (typeof scene.shapes)[number]) => {
    const paint = {
      fill: item.fill,
      "fill-opacity": String(Math.round(item.opacity * 100) / 100),
      stroke: item.outline ? ink : "none",
      "stroke-width": item.outline ? "3" : "0",
      "stroke-linejoin": "round",
      "stroke-linecap": "round"
    }
    const live = onTap !== undefined && tappable(item.key)
    const cls = [
      "transition-[fill,fill-opacity] duration-700 motion-reduce:transition-none",
      live ? "cursor-pointer" : "pointer-events-none"
    ]
    if (item.circle !== undefined) {
      const circle = h.circle
        .key(item.key)
        .class(...cls)
        .attrs({ cx: String(item.circle[0]), cy: String(item.circle[1]), r: String(item.circle[2]), ...paint })
      return live ? circle.on("click", onTap(item.key)) : circle
    }
    const path = h.path
      .key(item.key)
      .class(...cls)
      .attrs({ d: item.d ?? "", ...paint })
    return live ? path.on("click", onTap(item.key)) : path
  }
  const sky = h.rect
    .class(onTap === undefined ? "pointer-events-none" : "cursor-pointer")
    .attrs({ width: "400", height: "400", fill: `url(#${options.id})` })
  return h.svg
    .class("block size-full select-none")
    .attrs({ viewBox: "0 0 400 400", role: "img", "aria-label": options.label })
    .children(
      h.defs.children(
        h.linearGradient
          .attrs({ id: options.id, x1: "0", y1: "0", x2: "0", y2: "1" })
          .children(
            h.stop.attrs({ offset: "0", "stop-color": scene.skyTop }),
            h.stop.attrs({ offset: "1", "stop-color": scene.skyBottom })
          )
      ),
      onTap === undefined ? sky : sky.on("click", onTap("sky")),
      scene.shapes.map(shape)
    )
}

const glyphPaths: Readonly<Record<StageLayer | "world", string>> = {
  sky: "M10 26 Q4 26 4 20 Q4 14 11 14 Q13 7 21 7 Q29 7 31 14 Q38 14 38 21 Q38 26 32 26Z",
  far: "M2 34 L13 14 L20 24 L27 10 L40 34Z",
  ground: "M2 30 Q12 20 22 26 Q32 32 40 22 L40 38 L2 38Z",
  glow: "M21 4 L25 16 L38 17 L28 25 L31 38 L21 31 L11 38 L14 25 L4 17 L17 16Z",
  world: "M2 34 Q12 16 22 26 Q30 14 40 30 L40 38 L2 38Z"
}

export const LayerGlyph = <M>(h: Html.H<M>, layer: StageLayer | "world", color: string) =>
  h.svg
    .class("size-10")
    .attrs({ viewBox: "0 0 42 42", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: glyphPaths[layer],
        fill: color,
        stroke: ink,
        "stroke-width": "2.5",
        "stroke-linejoin": "round"
      })
    )

const harmonyDots: Readonly<Record<Harmony, ReadonlyArray<number>>> = {
  free: [],
  mono: [0],
  analogous: [-35, 0, 35],
  complementary: [0, 180],
  triadic: [0, 120, 240]
}

const at = (angle: number): readonly [number, number] => [
  21 + 13 * Math.cos(((angle - 90) * Math.PI) / 180),
  21 + 13 * Math.sin(((angle - 90) * Math.PI) / 180)
]

export const HarmonyGlyph = <M>(h: Html.H<M>, harmony: Harmony, colors: StageColors) => {
  const dots = harmonyDots[harmony]
  const fills = [colors.sky, colors.ground, colors.glow, colors.far]
  return h.svg
    .class("size-10")
    .attrs({ viewBox: "0 0 42 42", "aria-hidden": "true" })
    .children(
      h.circle.attrs({
        cx: "21",
        cy: "21",
        r: "13",
        fill: "none",
        stroke: ink,
        "stroke-width": "2",
        "stroke-dasharray": harmony === "free" ? "3 4" : "none"
      }),
      dots.length > 1 &&
        h.path.attrs({
          d: dots.map((angle, index) => `${index === 0 ? "M" : "L"}${at(angle).join(" ")}`).join(" ") + "Z",
          fill: "none",
          stroke: ink,
          "stroke-width": "2"
        }),
      harmony === "mono"
        ? [6, 10, 14].map((r, index) =>
            h.circle.key(String(r)).attrs({
              cx: "21",
              cy: "21",
              r: String(14 - r + 4),
              fill: fills[index] ?? colors.sky,
              stroke: ink,
              "stroke-width": "1.5"
            })
          )
        : dots.map((angle, index) =>
            h.circle.key(String(angle)).attrs({
              cx: String(at(angle)[0]),
              cy: String(at(angle)[1]),
              r: "5.5",
              fill: fills[index] ?? colors.sky,
              stroke: ink,
              "stroke-width": "2"
            })
          )
    )
}

export const DepthGlyph = <M>(h: Html.H<M>, colors: StageColors) =>
  h.svg
    .class("size-10")
    .attrs({ viewBox: "0 0 42 42", "aria-hidden": "true" })
    .children(
      h.path.attrs({ d: "M2 28 L14 12 L24 24 L32 14 L40 28Z", fill: colors.sky, stroke: ink, "stroke-width": "2" }),
      h.path.attrs({ d: "M2 38 L12 24 L22 34 L30 26 L40 38Z", fill: colors.ground, stroke: ink, "stroke-width": "2.5" })
    )

const mouths: Readonly<Record<MoodId, string>> = {
  happy: "M30 60 Q50 80 70 60",
  sleepy: "M44 66 Q50 72 56 66 Q50 60 44 66Z",
  spooky: "M30 66 Q36 58 42 66 Q48 74 54 66 Q60 58 66 66 Q70 70 72 66",
  calm: "M36 64 Q50 72 64 64",
  party: "M30 58 Q50 86 70 58Z",
  stormy: "M34 70 Q50 58 66 70"
}

export const MoodFace = <M>(h: Html.H<M>, mood: MoodId) => {
  const face = MoodFaces[mood]
  const closed = mood === "sleepy" || mood === "calm"
  const eyes = closed
    ? [
        h.path.key("l").attrs({
          d: mood === "sleepy" ? "M30 44 Q36 50 42 44" : "M30 46 Q36 40 42 46",
          fill: "none",
          stroke: ink,
          "stroke-width": "4",
          "stroke-linecap": "round"
        }),
        h.path.key("r").attrs({
          d: mood === "sleepy" ? "M58 44 Q64 50 70 44" : "M58 46 Q64 40 70 46",
          fill: "none",
          stroke: ink,
          "stroke-width": "4",
          "stroke-linecap": "round"
        })
      ]
    : [
        h.circle.key("l").attrs({ cx: "36", cy: "44", r: mood === "spooky" ? "8" : "5.5", fill: ink }),
        h.circle.key("r").attrs({ cx: "64", cy: "44", r: mood === "spooky" ? "8" : "5.5", fill: ink }),
        mood === "spooky" && h.circle.key("lg").attrs({ cx: "38", cy: "41", r: "2.5", fill: StageLight.white }),
        mood === "spooky" && h.circle.key("rg").attrs({ cx: "66", cy: "41", r: "2.5", fill: StageLight.white })
      ]
  return h.svg
    .class("size-full")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      mood === "party" &&
        h.path.attrs({ d: "M38 16 L50 2 L62 16Z", fill: StageLight.sun, stroke: ink, "stroke-width": "3" }),
      h.circle.attrs({ cx: "50", cy: "52", r: "40", fill: face.face, stroke: ink, "stroke-width": "4" }),
      mood !== "stormy" &&
        mood !== "spooky" && [
          h.circle.key("cl").attrs({ cx: "26", cy: "60", r: "7", fill: face.cheek }),
          h.circle.key("cr").attrs({ cx: "74", cy: "60", r: "7", fill: face.cheek })
        ],
      mood === "stormy" && [
        h.path.key("bl").attrs({ d: "M28 38 L42 33", stroke: ink, "stroke-width": "4", "stroke-linecap": "round" }),
        h.path.key("br").attrs({ d: "M72 38 L58 33", stroke: ink, "stroke-width": "4", "stroke-linecap": "round" })
      ],
      eyes,
      h.path.attrs({
        d: mouths[mood],
        fill: mood === "party" || mood === "sleepy" ? ink : "none",
        stroke: ink,
        "stroke-width": "4",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }),
      mood === "sleepy" &&
        h.path.attrs({
          d: "M78 14 H90 L78 26 H90",
          fill: "none",
          stroke: ink,
          "stroke-width": "3.5",
          "stroke-linejoin": "round"
        })
    )
}
