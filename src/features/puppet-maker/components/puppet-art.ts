import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { PuppetInks, PuppetTrims } from "../../../constants/puppet-maker.ts"
import type { PuppetEyes, PuppetHair, PuppetHat, PuppetKind, PuppetMouth } from "../../../constants/puppet-maker.ts"
import { starPolygon } from "../../../engine/geometry.ts"
import type { Puppet } from "../../../engine/puppet-maker.ts"

const outline = { stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round", "stroke-linecap": "round" } as const

const headTop = (kind: PuppetKind): number => (kind === "sock" ? 22 : 32)
const eyeY = (kind: PuppetKind): number => (kind === "sock" ? 74 : 80)
const mouthY = (kind: PuppetKind): number => (kind === "sock" ? 112 : 114)

const starPoints = (x: number, y: number, size: number): string =>
  starPolygon({ x, y }, size, size * 0.45)
    .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(" ")

const Eye = <M>(h: Html.H<M>, eyes: PuppetEyes, x: number, y: number, body: string) => {
  switch (eyes) {
    case "round":
      return h.g.children(
        h.circle.attrs({ cx: String(x), cy: String(y), r: "11", fill: PuppetTrims.white, ...outline }),
        h.circle.attrs({ cx: String(x + 1), cy: String(y + 1), r: "5", fill: PuppetTrims.pupil }),
        h.circle.attrs({ cx: String(x + 3), cy: String(y - 1.5), r: "1.6", fill: PuppetTrims.white })
      )
    case "sleepy":
      return h.g.children(
        h.circle.attrs({ cx: String(x), cy: String(y), r: "11", fill: PuppetTrims.white, ...outline }),
        h.circle.attrs({ cx: String(x), cy: String(y + 4), r: "4.5", fill: PuppetTrims.pupil }),
        h.path.attrs({ d: `M${x - 11} ${y}a11 11 0 0 1 22 0z`, fill: body, ...outline }),
        h.path.attrs({
          d: `M${x - 9} ${y + 1}l-3 4 M${x} ${y + 1}v5 M${x + 9} ${y + 1}l3 4`,
          stroke: Ink,
          "stroke-width": "2"
        })
      )
    case "googly":
      return h.g.children(
        h.circle.attrs({ cx: String(x), cy: String(y), r: "14", fill: PuppetTrims.white, ...outline }),
        h.circle.attrs({ cx: String(x + (x < 100 ? -4 : 5)), cy: String(y + 5), r: "6.5", fill: PuppetTrims.pupil })
      )
    case "stars":
      return h.polygon.attrs({ points: starPoints(x, y, 13), fill: PuppetTrims.star, ...outline, "stroke-width": "3" })
  }
}

const Mouth = <M>(h: Html.H<M>, mouth: PuppetMouth, y: number, talking: boolean) => {
  if (talking) {
    return h.g.children(
      h.ellipse.attrs({ cx: "100", cy: String(y + 2), rx: "20", ry: "15", fill: PuppetTrims.mouth, ...outline }),
      h.ellipse.attrs({ cx: "100", cy: String(y + 10), rx: "10", ry: "5", fill: PuppetTrims.tongue })
    )
  }
  switch (mouth) {
    case "smile":
      return h.path.attrs({ d: `M78 ${y - 4}q22 22 44 0`, fill: "none", ...outline, "stroke-width": "4.5" })
    case "open":
      return h.ellipse.attrs({ cx: "100", cy: String(y), rx: "11", ry: "13", fill: PuppetTrims.mouth, ...outline })
    case "tongue":
      return h.g.children(
        h.path.attrs({ d: `M76 ${y - 6}q24 30 48 0z`, fill: PuppetTrims.mouth, ...outline }),
        h.path.attrs({ d: `M93 ${y + 4}q7 16 14 0z`, fill: PuppetTrims.tongue, ...outline, "stroke-width": "2.5" })
      )
    case "teeth":
      return h.g.children(
        h.path.attrs({ d: `M74 ${y - 8}h52q-4 24-26 24t-26-24z`, fill: PuppetTrims.mouth, ...outline }),
        h.path.attrs({
          d: `M80 ${y - 8}h40v6h-40z`,
          fill: PuppetTrims.white,
          stroke: Ink,
          "stroke-width": "2"
        }),
        h.path.attrs({ d: `M90 ${y - 8}v6 M100 ${y - 8}v6 M110 ${y - 8}v6`, stroke: Ink, "stroke-width": "1.6" })
      )
  }
}

const Hair = <M>(h: Html.H<M>, hair: PuppetHair, top: number) => {
  switch (hair) {
    case "none":
      return null
    case "curly":
      return h.g.children(
        [-36, -18, 0, 18, 36].map((dx, index) =>
          h.circle.key(`curl-${index}`).attrs({
            cx: String(100 + dx),
            cy: String(top + 6 + Math.abs(dx) * 0.35),
            r: "13",
            fill: PuppetTrims.hair,
            ...outline,
            "stroke-width": "3"
          })
        )
      )
    case "spiky":
      return h.path.attrs({
        d: `M60 ${top + 22}l6-26 10 18 8-28 10 24 6-30 6 30 10-24 8 28 10-18 6 26z`,
        fill: PuppetTrims.hair,
        ...outline,
        "stroke-width": "3"
      })
    case "yarn":
      return h.path.attrs({
        d: `M62 ${top + 26}c-8-20 8-26 10-12 0-22 16-24 16-6 2-20 22-20 22 0 0-18 16-16 16 6 2-14 18-8 10 12`,
        fill: "none",
        stroke: PuppetTrims.yarn,
        "stroke-width": "9",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })
  }
}

const Hat = <M>(h: Html.H<M>, hat: PuppetHat, top: number, hair: boolean) => {
  const base = top + (hair ? -6 : 4)
  switch (hat) {
    case "none":
      return null
    case "crown":
      return h.g.children(
        h.path.attrs({
          d: `M72 ${base}v-28l12 12 16-20 16 20 12-12v28z`,
          fill: PuppetTrims.crown,
          ...outline
        }),
        h.circle.attrs({
          cx: "100",
          cy: String(base - 12),
          r: "5",
          fill: PuppetTrims.gem,
          stroke: Ink,
          "stroke-width": "2.5"
        })
      )
    case "party":
      return h.g.children(
        h.path.attrs({ d: `M80 ${base}l20-50 20 50z`, fill: PuppetTrims.party, ...outline }),
        h.path.attrs({
          d: `M88 ${base - 20}l18 6 M93 ${base - 33}l10 4`,
          stroke: PuppetTrims.partyStripe,
          "stroke-width": "5",
          "stroke-linecap": "round"
        }),
        h.circle.attrs({
          cx: "100",
          cy: String(base - 52),
          r: "7",
          fill: PuppetTrims.partyStripe,
          ...outline,
          "stroke-width": "3"
        })
      )
    case "tophat":
      return h.g.children(
        h.rect.attrs({
          x: "62",
          y: String(base - 8),
          width: "76",
          height: "10",
          rx: "4",
          fill: PuppetTrims.tophat,
          ...outline
        }),
        h.rect.attrs({
          x: "76",
          y: String(base - 50),
          width: "48",
          height: "44",
          rx: "4",
          fill: PuppetTrims.tophat,
          ...outline
        }),
        h.rect.attrs({ x: "77", y: String(base - 20), width: "46", height: "9", fill: PuppetTrims.band })
      )
    case "bow":
      return h.g
        .attrs({ transform: `translate(132 ${top + 16}) rotate(20)` })
        .children(
          h.path.attrs({ d: "M0 0l-20-13v26z M0 0l20-13v26z", fill: PuppetTrims.bow, ...outline, "stroke-width": "3" }),
          h.circle.attrs({ cx: "0", cy: "0", r: "5.5", fill: PuppetTrims.bow, ...outline, "stroke-width": "3" })
        )
  }
}

const Body = <M>(h: Html.H<M>, kind: PuppetKind, color: string) =>
  kind === "sock"
    ? h.g.children(
        h.path.attrs({ d: "M52 240V70a48 48 0 0 1 96 0V240z", fill: color, ...outline }),
        h.path.attrs({ d: "M52 202h96v38H52z", fill: PuppetTrims.white, ...outline }),
        h.path.attrs({
          d: "M64 206v30 M80 206v30 M96 206v30 M112 206v30 M128 206v30",
          stroke: color,
          "stroke-width": "5"
        })
      )
    : h.g.children(
        h.rect.attrs({ x: "92", y: "140", width: "16", height: "100", rx: "6", fill: PuppetTrims.stick, ...outline }),
        h.circle.attrs({ cx: "100", cy: "92", r: "60", fill: color, ...outline })
      )

export interface PuppetArtOptions {
  readonly puppet: Puppet
  readonly talking: boolean
}

export const PuppetArt = <M>(h: Html.H<M>, options: PuppetArtOptions) => {
  const { puppet } = options
  const color = PuppetInks[puppet.color]
  const top = headTop(puppet.kind)
  const y = eyeY(puppet.kind)
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 -30 200 270", "aria-hidden": "true" })
    .children(
      Body(h, puppet.kind, color),
      puppet.hair !== null && Hair(h, puppet.hair, top),
      h.circle.attrs({ cx: "70", cy: String(y + 26), r: "8", fill: PuppetTrims.cheek, opacity: "0.6" }),
      h.circle.attrs({ cx: "130", cy: String(y + 26), r: "8", fill: PuppetTrims.cheek, opacity: "0.6" }),
      puppet.eyes === null
        ? h.path.attrs({
            d: `M72 ${y}h12 M116 ${y}h12`,
            stroke: Ink,
            "stroke-width": "3",
            "stroke-dasharray": "3 4",
            opacity: "0.5"
          })
        : h.g.children(Eye(h, puppet.eyes, 78, y, color), Eye(h, puppet.eyes, 122, y, color)),
      puppet.mouth === null
        ? h.path.attrs({
            d: `M84 ${mouthY(puppet.kind)}h32`,
            stroke: Ink,
            "stroke-width": "3",
            "stroke-dasharray": "3 4",
            opacity: "0.5"
          })
        : Mouth(h, puppet.mouth, mouthY(puppet.kind), options.talking),
      puppet.hat !== null && Hat(h, puppet.hat, top, puppet.hair !== null && puppet.hair !== "none")
    )
}

export const PartPreview = <M>(h: Html.H<M>, puppet: Puppet) => PuppetArt(h, { puppet, talking: false })
