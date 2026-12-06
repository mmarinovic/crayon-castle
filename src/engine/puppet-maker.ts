import { Ink } from "../constants/brand.ts"
import {
  EyeIds,
  HairIds,
  HatIds,
  MouthIds,
  PuppetColorIds,
  PuppetInks,
  PuppetKindIds,
  PuppetTrims
} from "../constants/puppet-maker.ts"
import type {
  PuppetColor,
  PuppetEyes,
  PuppetHair,
  PuppetHat,
  PuppetKind,
  PuppetMouth
} from "../constants/puppet-maker.ts"
import { starPolygon } from "./geometry.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { svgDocument, svgPart } from "./svg-parts.ts"
import type { SvgPart } from "./svg-parts.ts"

export const PuppetStepIds = ["body", "eyes", "mouth", "hair", "hat"] as const
export type PuppetStep = (typeof PuppetStepIds)[number]

export interface Puppet {
  readonly kind: PuppetKind
  readonly color: PuppetColor
  readonly eyes: PuppetEyes | null
  readonly mouth: PuppetMouth | null
  readonly hair: PuppetHair | null
  readonly hat: PuppetHat | null
}

export const blankPuppet = (kind: PuppetKind, color: PuppetColor): Puppet => ({
  kind,
  color,
  eyes: null,
  mouth: null,
  hair: null,
  hat: null
})

const pick = <A>(items: ReadonlyArray<A>, random: Random, fallback: A): A =>
  items[randomInt(random, 0, items.length - 1)] ?? fallback

export const startPuppet = (seed: number): Puppet => {
  const random = seededRandom(seed)
  return blankPuppet(pick(PuppetKindIds, random, "sock"), pick(PuppetColorIds, random, "blue"))
}

export const surprisePuppet = (seed: number): Puppet => {
  const random = seededRandom(seed * 7 + 3)
  return {
    kind: pick(PuppetKindIds, random, "sock"),
    color: pick(PuppetColorIds, random, "blue"),
    eyes: pick(EyeIds, random, "round"),
    mouth: pick(MouthIds, random, "smile"),
    hair: pick(HairIds, random, "none"),
    hat: pick(HatIds, random, "none")
  }
}

export const nextStep = (step: PuppetStep): PuppetStep | null => PuppetStepIds[PuppetStepIds.indexOf(step) + 1] ?? null

export const isReady = (puppet: Puppet): boolean => puppet.eyes !== null && puppet.mouth !== null

export const stepDone = (puppet: Puppet, step: PuppetStep): boolean =>
  step === "body"
    ? true
    : step === "eyes"
      ? puppet.eyes !== null
      : step === "mouth"
        ? puppet.mouth !== null
        : step === "hair"
          ? puppet.hair !== null
          : puppet.hat !== null

export const greetingOrder = (seed: number, count: number): ReadonlyArray<number> =>
  shuffle(
    Array.from({ length: count }, (_, index) => index),
    seededRandom(seed + 11)
  )

export const greetingAt = (seed: number, talks: number, count: number): number => {
  const order = greetingOrder(seed + Math.floor(talks / Math.max(1, count)), count)
  return order[talks % Math.max(1, count)] ?? 0
}

const outline = { stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round", "stroke-linecap": "round" } as const

const headTop = (kind: PuppetKind): number => (kind === "sock" ? 22 : 32)
const eyeY = (kind: PuppetKind): number => (kind === "sock" ? 74 : 80)
const mouthY = (kind: PuppetKind): number => (kind === "sock" ? 112 : 114)

const starPoints = (x: number, y: number, size: number): string =>
  starPolygon({ x, y }, size, size * 0.45)
    .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(" ")

const eyeParts = (eyes: PuppetEyes, x: number, y: number, body: string): SvgPart => {
  switch (eyes) {
    case "round":
      return svgPart(
        "g",
        {},
        svgPart("circle", { cx: String(x), cy: String(y), r: "11", fill: PuppetTrims.white, ...outline }),
        svgPart("circle", { cx: String(x + 1), cy: String(y + 1), r: "5", fill: PuppetTrims.pupil }),
        svgPart("circle", { cx: String(x + 3), cy: String(y - 1.5), r: "1.6", fill: PuppetTrims.white })
      )
    case "sleepy":
      return svgPart(
        "g",
        {},
        svgPart("circle", { cx: String(x), cy: String(y), r: "11", fill: PuppetTrims.white, ...outline }),
        svgPart("circle", { cx: String(x), cy: String(y + 4), r: "4.5", fill: PuppetTrims.pupil }),
        svgPart("path", { d: `M${x - 11} ${y}a11 11 0 0 1 22 0z`, fill: body, ...outline }),
        svgPart("path", {
          d: `M${x - 9} ${y + 1}l-3 4 M${x} ${y + 1}v5 M${x + 9} ${y + 1}l3 4`,
          stroke: Ink,
          "stroke-width": "2"
        })
      )
    case "googly":
      return svgPart(
        "g",
        {},
        svgPart("circle", { cx: String(x), cy: String(y), r: "14", fill: PuppetTrims.white, ...outline }),
        svgPart("circle", { cx: String(x + (x < 100 ? -4 : 5)), cy: String(y + 5), r: "6.5", fill: PuppetTrims.pupil })
      )
    case "stars":
      return svgPart("polygon", {
        points: starPoints(x, y, 13),
        fill: PuppetTrims.star,
        ...outline,
        "stroke-width": "3"
      })
  }
}

const mouthParts = (mouth: PuppetMouth, y: number, talking: boolean): SvgPart => {
  if (talking) {
    return svgPart(
      "g",
      {},
      svgPart("ellipse", { cx: "100", cy: String(y + 2), rx: "20", ry: "15", fill: PuppetTrims.mouth, ...outline }),
      svgPart("ellipse", { cx: "100", cy: String(y + 10), rx: "10", ry: "5", fill: PuppetTrims.tongue })
    )
  }
  switch (mouth) {
    case "smile":
      return svgPart("path", { d: `M78 ${y - 4}q22 22 44 0`, fill: "none", ...outline, "stroke-width": "4.5" })
    case "open":
      return svgPart("ellipse", { cx: "100", cy: String(y), rx: "11", ry: "13", fill: PuppetTrims.mouth, ...outline })
    case "tongue":
      return svgPart(
        "g",
        {},
        svgPart("path", { d: `M76 ${y - 6}q24 30 48 0z`, fill: PuppetTrims.mouth, ...outline }),
        svgPart("path", { d: `M93 ${y + 4}q7 16 14 0z`, fill: PuppetTrims.tongue, ...outline, "stroke-width": "2.5" })
      )
    case "teeth":
      return svgPart(
        "g",
        {},
        svgPart("path", { d: `M74 ${y - 8}h52q-4 24-26 24t-26-24z`, fill: PuppetTrims.mouth, ...outline }),
        svgPart("path", { d: `M80 ${y - 8}h40v6h-40z`, fill: PuppetTrims.white, stroke: Ink, "stroke-width": "2" }),
        svgPart("path", { d: `M90 ${y - 8}v6 M100 ${y - 8}v6 M110 ${y - 8}v6`, stroke: Ink, "stroke-width": "1.6" })
      )
  }
}

const hairParts = (hair: PuppetHair, top: number): ReadonlyArray<SvgPart> => {
  switch (hair) {
    case "none":
      return []
    case "curly":
      return [-36, -18, 0, 18, 36].map((dx) =>
        svgPart("circle", {
          cx: String(100 + dx),
          cy: String(top + 6 + Math.abs(dx) * 0.35),
          r: "13",
          fill: PuppetTrims.hair,
          ...outline,
          "stroke-width": "3"
        })
      )
    case "spiky":
      return [
        svgPart("path", {
          d: `M60 ${top + 22}l6-26 10 18 8-28 10 24 6-30 6 30 10-24 8 28 10-18 6 26z`,
          fill: PuppetTrims.hair,
          ...outline,
          "stroke-width": "3"
        })
      ]
    case "yarn":
      return [
        svgPart("path", {
          d: `M62 ${top + 26}c-8-20 8-26 10-12 0-22 16-24 16-6 2-20 22-20 22 0 0-18 16-16 16 6 2-14 18-8 10 12`,
          fill: "none",
          stroke: PuppetTrims.yarn,
          "stroke-width": "9",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        })
      ]
  }
}

const hatParts = (hat: PuppetHat, top: number, hair: boolean): ReadonlyArray<SvgPart> => {
  const base = top + (hair ? -6 : 4)
  switch (hat) {
    case "none":
      return []
    case "crown":
      return [
        svgPart("path", { d: `M72 ${base}v-28l12 12 16-20 16 20 12-12v28z`, fill: PuppetTrims.crown, ...outline }),
        svgPart("circle", {
          cx: "100",
          cy: String(base - 12),
          r: "5",
          fill: PuppetTrims.gem,
          stroke: Ink,
          "stroke-width": "2.5"
        })
      ]
    case "party":
      return [
        svgPart("path", { d: `M80 ${base}l20-50 20 50z`, fill: PuppetTrims.party, ...outline }),
        svgPart("path", {
          d: `M88 ${base - 20}l18 6 M93 ${base - 33}l10 4`,
          stroke: PuppetTrims.partyStripe,
          "stroke-width": "5",
          "stroke-linecap": "round"
        }),
        svgPart("circle", {
          cx: "100",
          cy: String(base - 52),
          r: "7",
          fill: PuppetTrims.partyStripe,
          ...outline,
          "stroke-width": "3"
        })
      ]
    case "tophat":
      return [
        svgPart("rect", {
          x: "62",
          y: String(base - 8),
          width: "76",
          height: "10",
          rx: "4",
          fill: PuppetTrims.tophat,
          ...outline
        }),
        svgPart("rect", {
          x: "76",
          y: String(base - 50),
          width: "48",
          height: "44",
          rx: "4",
          fill: PuppetTrims.tophat,
          ...outline
        }),
        svgPart("rect", { x: "77", y: String(base - 20), width: "46", height: "9", fill: PuppetTrims.band })
      ]
    case "bow":
      return [
        svgPart(
          "g",
          { transform: `translate(132 ${top + 16}) rotate(20)` },
          svgPart("path", {
            d: "M0 0l-20-13v26z M0 0l20-13v26z",
            fill: PuppetTrims.bow,
            ...outline,
            "stroke-width": "3"
          }),
          svgPart("circle", { cx: "0", cy: "0", r: "5.5", fill: PuppetTrims.bow, ...outline, "stroke-width": "3" })
        )
      ]
  }
}

const bodyParts = (kind: PuppetKind, color: string): ReadonlyArray<SvgPart> =>
  kind === "sock"
    ? [
        svgPart("path", { d: "M52 240V70a48 48 0 0 1 96 0V240z", fill: color, ...outline }),
        svgPart("path", { d: "M52 202h96v38H52z", fill: PuppetTrims.white, ...outline }),
        svgPart("path", {
          d: "M64 206v30 M80 206v30 M96 206v30 M112 206v30 M128 206v30",
          stroke: color,
          "stroke-width": "5"
        })
      ]
    : [
        svgPart("rect", {
          x: "92",
          y: "140",
          width: "16",
          height: "100",
          rx: "6",
          fill: PuppetTrims.stick,
          ...outline
        }),
        svgPart("circle", { cx: "100", cy: "92", r: "60", fill: color, ...outline })
      ]

export const PuppetViewBox = "0 -30 200 270"

export const puppetParts = (puppet: Puppet, talking: boolean): ReadonlyArray<SvgPart> => {
  const color = PuppetInks[puppet.color]
  const top = headTop(puppet.kind)
  const y = eyeY(puppet.kind)
  const mouth = mouthY(puppet.kind)
  return [
    ...bodyParts(puppet.kind, color),
    ...(puppet.hair === null ? [] : hairParts(puppet.hair, top)),
    svgPart("circle", { cx: "70", cy: String(y + 26), r: "8", fill: PuppetTrims.cheek, opacity: "0.6" }),
    svgPart("circle", { cx: "130", cy: String(y + 26), r: "8", fill: PuppetTrims.cheek, opacity: "0.6" }),
    puppet.eyes === null
      ? svgPart("path", {
          d: `M72 ${y}h12 M116 ${y}h12`,
          stroke: Ink,
          "stroke-width": "3",
          "stroke-dasharray": "3 4",
          opacity: "0.5"
        })
      : svgPart("g", {}, eyeParts(puppet.eyes, 78, y, color), eyeParts(puppet.eyes, 122, y, color)),
    puppet.mouth === null
      ? svgPart("path", {
          d: `M84 ${mouth}h32`,
          stroke: Ink,
          "stroke-width": "3",
          "stroke-dasharray": "3 4",
          opacity: "0.5"
        })
      : mouthParts(puppet.mouth, mouth, talking),
    ...(puppet.hat === null ? [] : hatParts(puppet.hat, top, puppet.hair !== null && puppet.hair !== "none"))
  ]
}

export const stageParts: ReadonlyArray<SvgPart> = [
  svgPart("path", { d: "M0 0h70c-10 80 10 200 0 300H0z", fill: PuppetTrims.curtain }),
  svgPart("path", { d: "M400 0h-70c10 80-10 200 0 300h70z", fill: PuppetTrims.curtain }),
  svgPart("path", {
    d: "M24 0c-6 100 6 200 0 300 M48 0c-4 100 4 200 0 300 M376 0c6 100-6 200 0 300 M352 0c4 100-4 200 0 300",
    stroke: PuppetTrims.curtainFold,
    "stroke-width": "6",
    fill: "none"
  }),
  svgPart("path", {
    d: "M0 0h400v26c-30 14-60 14-80 0-30 14-60 14-80 0-30 14-60 14-80 0-30 14-60 14-80 0-30 14-60 14-80 0z",
    fill: PuppetTrims.curtain
  }),
  svgPart("rect", { x: "0", y: "252", width: "400", height: "48", fill: PuppetTrims.stage })
]

export const puppetSvg = (puppet: Puppet, size: number): string => {
  const height = 288
  const scale = height / 270
  const left = 200 - 100 * scale
  return svgDocument("0 0 400 400", size, [
    svgPart("rect", { x: "0", y: "0", width: "400", height: "400", fill: PuppetTrims.backdrop }),
    svgPart("g", { transform: `scale(1 ${400 / 300})` }, ...stageParts),
    svgPart(
      "g",
      { transform: `translate(${left} ${400 - height}) scale(${scale}) translate(0 30)` },
      ...puppetParts(puppet, false)
    )
  ])
}
