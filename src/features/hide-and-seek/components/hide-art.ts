import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { Ink } from "../../../constants/brand.ts"
import { Backdrops, HideTrims } from "../../../constants/hide-and-seek.ts"
import type { HideBackdrop, HideCover, HideSceneShape } from "../../../constants/hide-and-seek.ts"

const GhostFill = String(AppConfig.hideAndSeek.ghostFill)

const line = { stroke: Ink, "stroke-width": "4", "stroke-linejoin": "round" } as const

export const CritterBody = <M>(h: Html.H<M>, paint: string, ghost = false) => {
  const look = {
    fill: paint,
    "fill-opacity": ghost ? GhostFill : undefined,
    "stroke-dasharray": ghost ? "7 6" : "none",
    ...line
  }
  return [
    h.circle.key("ear-left").attrs({ cx: "24", cy: "16", r: "12", ...look }),
    h.circle.key("ear-right").attrs({ cx: "76", cy: "16", r: "12", ...look }),
    h.circle.key("inner-left").attrs({ cx: "24", cy: "16", r: "5", fill: HideTrims.cheek }),
    h.circle.key("inner-right").attrs({ cx: "76", cy: "16", r: "5", fill: HideTrims.cheek }),
    h.path.key("body").attrs({ d: "M8 95V50A42 42 0 0 1 92 50V95Z", ...look }),
    h.ellipse.key("eye-left").attrs({ cx: "35", cy: "46", rx: "11", ry: "13", fill: HideTrims.eye, ...line }),
    h.ellipse.key("eye-right").attrs({ cx: "65", cy: "46", rx: "11", ry: "13", fill: HideTrims.eye, ...line }),
    h.circle.key("pupil-left").attrs({ cx: "37", cy: "49", r: "6", fill: Ink }),
    h.circle.key("pupil-right").attrs({ cx: "63", cy: "49", r: "6", fill: Ink }),
    h.circle.key("cheek-left").attrs({ cx: "20", cy: "66", r: "6", fill: HideTrims.cheek }),
    h.circle.key("cheek-right").attrs({ cx: "80", cy: "66", r: "6", fill: HideTrims.cheek }),
    h.path.key("smile").attrs({ d: "M41 66q9 8 18 0", fill: "none", ...line, "stroke-linecap": "round" })
  ]
}

export const CritterFace = <M>(h: Html.H<M>, paint: string, ghost: boolean) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 95", "aria-hidden": "true" })
    .children(CritterBody(h, paint, ghost))

const bushBalls = [
  { cx: 22, cy: 54, r: 22 },
  { cx: 78, cy: 54, r: 22 },
  { cx: 50, cy: 36, r: 30 },
  { cx: 34, cy: 58, r: 22 },
  { cx: 66, cy: 58, r: 22 }
] as const

export const CoverArt = <M>(h: Html.H<M>, cover: HideCover) => {
  switch (cover) {
    case "bush":
      return [
        ...bushBalls.map((ball, index) =>
          h.circle.key(`edge-${index}`).attrs({
            cx: String(ball.cx),
            cy: String(ball.cy),
            r: String(ball.r),
            fill: HideTrims.bush,
            ...line
          })
        ),
        ...bushBalls.map((ball, index) =>
          h.circle
            .key(`leaf-${index}`)
            .attrs({ cx: String(ball.cx), cy: String(ball.cy), r: String(ball.r - 2), fill: HideTrims.bush })
        ),
        h.path.key("shine").attrs({
          d: "M32 30q8-10 20-10 M66 46q6-4 12-2",
          fill: "none",
          stroke: HideTrims.bushLight,
          "stroke-width": "5",
          "stroke-linecap": "round"
        })
      ]
    case "rock":
      return [
        h.path.key("rock").attrs({ d: "M4 80C0 52 18 16 50 16C82 16 100 50 96 80Z", fill: HideTrims.rock, ...line }),
        h.path.key("shine").attrs({
          d: "M28 34q12-10 26-8",
          fill: "none",
          stroke: HideTrims.rockLight,
          "stroke-width": "6",
          "stroke-linecap": "round"
        })
      ]
    case "crate":
      return [
        h.rect
          .key("box")
          .attrs({ x: "6", y: "18", width: "88", height: "62", rx: "3", fill: HideTrims.crate, ...line }),
        h.path.key("planks").attrs({
          d: "M6 39H94 M6 59H94 M14 22L86 76",
          fill: "none",
          stroke: HideTrims.crateDark,
          "stroke-width": "4"
        })
      ]
    case "stump":
      return [
        h.path.key("trunk").attrs({ d: "M12 80L18 24H82L88 80Z", fill: HideTrims.stump, ...line }),
        h.ellipse.key("top").attrs({ cx: "50", cy: "24", rx: "32", ry: "9", fill: HideTrims.stumpTop, ...line }),
        h.ellipse
          .key("ring")
          .attrs({ cx: "50", cy: "24", rx: "16", ry: "4", fill: "none", stroke: HideTrims.stump, "stroke-width": "3" }),
        h.path.key("bark").attrs({
          d: "M34 40V70 M58 44V76",
          fill: "none",
          stroke: Ink,
          "stroke-width": "3",
          "stroke-linecap": "round",
          "stroke-opacity": "0.4"
        })
      ]
  }
}

export const BackdropArt = <M>(h: Html.H<M>, backdrop: HideBackdrop, scene: HideSceneShape) => {
  const look = Backdrops[backdrop]
  const { width, height, horizon } = scene
  return [
    h.rect.key("sky").attrs({ x: "0", y: "0", width: String(width), height: String(height), fill: look.sky }),
    h.circle
      .key("sun")
      .attrs({ cx: String(width - 22), cy: "16", r: "9", fill: HideTrims.sun, stroke: Ink, "stroke-width": "1.5" }),
    h.path.key("cloud").attrs({
      d: "M22 22a6 6 0 0 1 10-4a7 7 0 0 1 13 2a5 5 0 0 1 0 10H24a4 4 0 0 1-2-8z",
      fill: HideTrims.cloud,
      stroke: Ink,
      "stroke-width": "1.5"
    }),
    h.path.key("far").attrs({
      d: `M0 ${horizon}q${width / 4}-10 ${width / 2} 0t${width / 2} 0V${height}H0z`,
      fill: look.far,
      stroke: Ink,
      "stroke-width": "1.5"
    }),
    h.path.key("ground").attrs({
      d: `M0 ${horizon + 8}q${width * 0.3125}-6 ${width * 0.625} 0t${width * 0.375} 0V${height}H0z`,
      fill: look.ground,
      stroke: Ink,
      "stroke-width": "1.5"
    })
  ]
}
