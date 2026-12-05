import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { PaintSceneBlank } from "../../../constants/warm-and-cool.ts"
import type { Side } from "../../../engine/warm-and-cool.ts"
import { animate } from "../../../components/game-kit/motion.ts"

const cloud = "M52 92a22 22 0 0 1 38-14 26 26 0 0 1 48 6 18 18 0 0 1-4 34H58a18 18 0 0 1-6-26z"

export const ScenePaths: Readonly<Record<Side, ReadonlyArray<string>>> = {
  warm: [
    "M0 0H400V300H0Z",
    "M300 44a46 46 0 1 1 0 92a46 46 0 1 1 0-92z",
    cloud,
    "M0 190Q100 118 200 168T400 148V300H0Z",
    "M0 244Q120 204 240 238T400 228V300H0Z",
    "M112 268L232 244L238 262L118 286Z",
    "M118 244L238 268L232 286L112 262Z",
    "M176 256C146 228 154 196 172 174C176 194 190 198 194 182C198 162 190 140 206 118C218 150 244 172 238 210C234 236 214 254 176 256Z",
    "M188 254C176 238 180 220 192 206C196 218 204 220 208 210C222 226 222 246 188 254Z"
  ],
  cool: [
    "M0 0H400V300H0Z",
    "M300 40a44 44 0 1 0 34 74a36 36 0 1 1-34-74z",
    cloud,
    "M84 204L160 84L190 128L216 96L300 204Z",
    "M160 84L138 120L156 112L170 128L184 118L190 128Z",
    "M0 196H400V300H0Z",
    "M0 244Q50 222 100 244T200 244T300 244T400 244V300H0Z",
    "M196 266L176 250L178 284Z",
    "M196 266C206 248 252 244 270 262C274 266 274 272 270 276C252 292 206 286 196 266Z"
  ]
}

export const PaintScene = <M>(
  h: Html.H<M>,
  options: {
    readonly side: Side
    readonly fills: ReadonlyArray<string>
    readonly fresh: number | null
    readonly label: string
    readonly partLabel: (index: number) => string
    readonly onPaint: ((index: number) => M) | null
  }
) =>
  h.div
    .class("relative aspect-[4/3]", options.onPaint === null ? "w-[88%]" : "w-[min(100cqw-12px,(100cqh-12px)*4/3)]")
    .children(
      h.svg
        .class(
          "block size-full overflow-hidden border-4 border-ink rounded-4xl bg-card shadow-hard-6 narrow:rounded-3xl narrow:border-3"
        )
        .attrs({ viewBox: "0 0 400 300", role: "group", "aria-label": options.label })
        .children(
          ScenePaths[options.side].map((d, index) => {
            const color = options.fills[index] ?? ""
            const shape = h.path.key(`${index}-${color}`).attrs({
              d,
              fill: color === "" ? PaintSceneBlank : color,
              stroke: Ink,
              "stroke-width": "4",
              "stroke-linejoin": "round"
            })
            if (options.onPaint === null) {
              return shape
            }
            const part = shape
              .class("cursor-pointer [transform-box:fill-box] origin-center")
              .attrs({ role: "button", "aria-label": options.partLabel(index) })
              .on("click", options.onPaint(index))
            return options.fresh === index && color !== "" ? part.onMount(animate("glow")) : part
          })
        )
    )
