import type { Html } from "@effect/ui/html"
import { SunsetDrawings, SunsetTrims } from "../../../constants/sunset-sky.ts"
import type { Sunset } from "../../../engine/sunset-sky.ts"
import { skyGradient, skyStops } from "../../../engine/sunset-sky.ts"
import { BandDropIds } from "../sunset-sky-message.ts"
import { animate } from "../../../components/game-kit/motion.ts"

export interface SkyBoardOptions<M> {
  readonly sunset: Sunset
  readonly inks: ReadonlyArray<string | null>
  readonly painted: { readonly band: number; readonly count: number } | null
  readonly revealed: boolean
  readonly tap: ((band: number) => M) | null
  readonly label: (band: number) => string
  readonly emptyLabel: string
}

export const Silhouette = <M>(h: Html.H<M>, sunset: Sunset, animate: boolean) => {
  const drawing = SunsetDrawings[sunset.scene]
  return h.svg
    .class("absolute inset-0 block size-full pointer-events-none")
    .attrs({ viewBox: "0 0 300 200", preserveAspectRatio: "none", "aria-hidden": "true" })
    .children(
      h.g
        .class(
          animate &&
            "opacity-100 translate-y-[18px] starting:opacity-0 starting:translate-y-[-30px] transition-[translate,opacity] duration-[2600ms] ease-out motion-reduce:transition-none"
        )
        .children(
          h.circle.attrs({
            cx: String(drawing.sun.x),
            cy: String(drawing.sun.y),
            r: String(drawing.sun.r + 8),
            fill: SunsetTrims.glow,
            opacity: "0.35"
          }),
          h.circle.attrs({
            cx: String(drawing.sun.x),
            cy: String(drawing.sun.y),
            r: String(drawing.sun.r),
            fill: SunsetTrims.sun
          })
        ),
      h.g
        .class(
          animate &&
            "translate-y-0 starting:translate-y-[90px] transition-[translate] duration-[1100ms] ease-out motion-reduce:transition-none"
        )
        .children(
          h.path.attrs({ d: drawing.land, fill: SunsetTrims.land }),
          drawing.lights !== "" && h.path.attrs({ d: drawing.lights, fill: SunsetTrims.lights })
        )
    )
}

export const SkyBoard = <M>(h: Html.H<M>, options: SkyBoardOptions<M>) => {
  const background = skyGradient(skyStops(options.inks))
  return h.div
    .class("relative size-full overflow-hidden bg-card transition-[background] duration-500")
    .style({ background: background ?? undefined })
    .children(
      options.revealed
        ? Silhouette(h, options.sunset, true)
        : h.div.class("absolute inset-0 flex flex-col").children(
            options.inks.map((ink, band) => {
              const lit = options.painted?.band === band
              const plain = h.button
                .key(`band-${band}-${lit ? (options.painted?.count ?? 0) : 0}`)
                .class(
                  "relative flex-1 min-h-0 p-0 border-0 transition-colors duration-150 data-drop-over:bg-sun/60 data-drop-over:outline-4 data-drop-over:outline-sun",
                  ink === null ? "bg-card/95 border-b-3 border-dashed border-ink/40 last:border-b-0" : "bg-transparent"
                )
                .attrs({
                  type: "button",
                  "aria-label": ink === null ? `${options.label(band)}: ${options.emptyLabel}` : options.label(band)
                })
                .attr("data-drop-id", BandDropIds.id(band))
                .disabled(options.tap === null)
              const base = lit ? plain.onMount(animate("glow")) : plain
              return (options.tap === null ? base : base.on("click", options.tap(band))).children(
                ink === null &&
                  h.span
                    .class(
                      "absolute inset-0 m-auto grid place-items-center size-9 border-3 border-dashed border-ink/50 rounded-full font-display text-[1.2rem] text-ink/60"
                    )
                    .attr("aria-hidden", "true")
                    .children(String(band + 1))
              )
            })
          )
    )
}
