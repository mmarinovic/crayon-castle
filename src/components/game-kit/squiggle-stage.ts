import { Mount } from "@effect/ui"
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Queue, Stream } from "effect"
import type { SquiggleState } from "../../board/squiggle-pad.ts"
import { SquigglePads, SquiggleSettings } from "../../services/squiggle-pads.ts"

const AttachSquiggle = Mount.makeStream(
  "AttachSquiggle",
  { args: { settings: SquiggleSettings } },
  (node: HTMLElement, { settings }, changes) =>
    Stream.callback<SquiggleState, never, SquigglePads>(
      Effect.fnUntraced(function* (queue) {
        const pads = yield* SquigglePads
        yield* pads
          .attach({ host: node, settings, onChange: (state) => Queue.offerUnsafe(queue, state) })
          .pipe(Effect.orDie)
        yield* Stream.runForEach(changes, (args) => pads.configure(args.settings)).pipe(Effect.forkScoped)
      })
    )
)

export const SquiggleStage = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: {
    readonly settings: SquiggleSettings
    readonly label: string
    readonly onChange: (state: SquiggleState) => M
    readonly overlay: C
  }
) =>
  h.div.class("relative w-[min(100cqw-10px,100cqh-10px)] aspect-square max-w-full").children(
    h.div
      .class(
        "absolute inset-0 overflow-hidden border-3 border-ink rounded-4xl bg-white shadow-hard-6 touch-none select-none [-webkit-touch-callout:none]",
        options.settings.drawing ? "cursor-crosshair" : "cursor-default"
      )
      .attrs({ role: "img", "aria-label": options.label, "data-pad": "" })
      .onMount(AttachSquiggle({ settings: options.settings }).pipe(Mount.map(options.onChange))),
    h.div.class("absolute inset-0 pointer-events-none rounded-4xl overflow-hidden").children(options.overlay)
  )

export const StageChip = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly place: "top" | "bottom"; readonly tone?: "sun" | "card"; readonly children: C }
) =>
  h.div
    .class(
      "absolute left-1/2 -translate-x-1/2 flex items-center gap-2 w-max max-w-[92%] m-0 px-4 py-2 border-3 border-ink rounded-full font-display text-[1.1rem] leading-tight text-center text-balance shadow-hard-3 pointer-events-none motion-safe:animate-swirl compact:text-[0.95rem] compact:px-3 compact:py-1.5",
      options.place === "top" ? "top-[4%]" : "bottom-[4%]",
      options.tone === "card" ? "bg-card" : "bg-sun"
    )
    .attr("role", "status")
    .children(options.children)
