import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Queue, Stream } from "effect"
import type { MusicPadState } from "../../../board/music-painting-pad.ts"
import { Icon } from "../../../components/icon.ts"
import { Instruments } from "../../../constants/music-painting.ts"
import type { InstrumentId, Tempo } from "../../../engine/music-painting.ts"
import type { Text } from "../../../i18n/text.ts"
import { MusicPaintingPads, MusicSettings } from "../../../services/music-painting-pads.ts"
import { button, ui } from "../../../styles/ui.ts"

const AttachMusicPad = Mount.makeStream(
  "AttachMusicPad",
  { args: { settings: MusicSettings } },
  (node: HTMLElement, { settings }, changes) =>
    Stream.callback<MusicPadState, never, MusicPaintingPads>(
      Effect.fnUntraced(function* (queue) {
        const pads = yield* MusicPaintingPads
        yield* pads
          .attach({ host: node, settings, onChange: (state) => Queue.offerUnsafe(queue, state) })
          .pipe(Effect.orDie)
        yield* Stream.runForEach(changes, (args) => pads.configure(args.settings)).pipe(Effect.forkScoped)
      })
    )
)

export const MusicStage = <M>(
  h: Html.H<M>,
  options: { readonly settings: MusicSettings; readonly label: string; readonly onChange: (state: MusicPadState) => M }
) =>
  h.div
    .class(
      "relative max-w-full max-h-full overflow-hidden border-3 border-ink rounded-3xl bg-white shadow-hard-6 touch-none select-none cursor-crosshair [-webkit-touch-callout:none]"
    )
    .attrs({ role: "img", "aria-label": options.label, "data-music-pad": "" })
    .onMount(AttachMusicPad({ settings: options.settings }).pipe(Mount.map(options.onChange)))

export const PlayButton = <M>(
  h: Html.H<M>,
  options: {
    readonly playing: boolean
    readonly invite: boolean
    readonly disabled: boolean
    readonly message: M
  },
  text: Text
) => {
  const strings = text.strings.games["music-painting"]
  return h.button
    .class(
      "relative flex flex-1 items-center justify-center gap-3 min-h-16 px-4 border-3 border-ink rounded-3xl shadow-hard-5 font-display text-[1.35rem] leading-none transition-transform duration-150 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none disabled:opacity-45 tall:min-h-14 tall:text-[1.15rem]",
      options.playing ? "bg-pink text-white" : "bg-sun text-ink",
      options.invite && "outline-4 outline-offset-4 outline-pink"
    )
    .attrs({
      type: "button",
      "aria-pressed": String(options.playing),
      "aria-label": options.playing ? strings.stop : strings.play
    })
    .disabled(options.disabled)
    .on("click", options.message)
    .children(
      h.span
        .class(
          "grid place-items-center size-11 rounded-full border-3 border-ink tall:size-10",
          options.playing ? "bg-white text-pink" : "bg-white text-ink",
          options.invite && "motion-safe:animate-bounce"
        )
        .children(
          h.svg
            .class("size-6")
            .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
            .children(
              h.path.attrs({
                d: options.playing ? "M7 6h4v12H7z M13 6h4v12h-4z" : "M8 5v14l11-7z",
                fill: "currentColor"
              })
            )
        ),
      h.span.class("small:sr-only").children(options.playing ? strings.stop : strings.play)
    )
}

export const TempoButtons = <M>(
  h: Html.H<M>,
  options: { readonly tempo: Tempo; readonly wide: boolean; readonly onPick: (tempo: Tempo) => M },
  text: Text
) => {
  const strings = text.strings.games["music-painting"]
  const items: ReadonlyArray<readonly [Tempo, "turtle" | "rabbit", string]> = [
    ["slow", "turtle", strings.slow],
    ["fast", "rabbit", strings.fast]
  ]
  return h.div
    .class("flex gap-2.5", options.wide && "flex-1")
    .attrs({ role: "group", "aria-label": strings.tempo })
    .children(
      items.map(([tempo, icon, label]) =>
        h.button
          .key(tempo)
          .class(
            "flex items-center justify-center gap-2 border-3 border-ink rounded-3xl shadow-hard-3 transition-transform duration-120 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none",
            options.wide ? "flex-1 h-16 px-2" : "flex-none size-14",
            options.tempo === tempo ? "bg-sun -rotate-2" : "bg-card"
          )
          .attrs({ type: "button", "aria-pressed": String(options.tempo === tempo), "aria-label": label, title: label })
          .on("click", options.onPick(tempo))
          .children(
            Icon(h, icon, options.wide ? "size-10" : "size-8"),
            options.wide && h.span.class("font-display text-[1rem] leading-tight text-left").children(label)
          )
      )
    )
}

export const InstrumentFace = <M>(h: Html.H<M>, current: InstrumentId) => {
  const instrument = Instruments.find((candidate) => candidate.id === current) ?? Instruments[0]
  return h.span
    .class(
      "grid place-items-center size-full rounded-[10px] pointer-events-none",
      instrument?.light === true ? "text-white" : "text-ink"
    )
    .style({ background: instrument?.color ?? "transparent" })
    .children(
      h.svg
        .class("size-8")
        .attrs({
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "aria-hidden": "true"
        })
        .children(h.path.attr("d", instrument?.glyph ?? ""))
    )
}

export const InstrumentSwatches = <M>(
  h: Html.H<M>,
  options: { readonly current: InstrumentId; readonly onPick: (instrument: InstrumentId) => M },
  text: Text
) => {
  const strings = text.strings.games["music-painting"]
  return h.div
    .class("grid grid-cols-4 gap-2.5 p-1 tall:gap-2")
    .attrs({ role: "group", "aria-label": strings.instruments })
    .children(
      Instruments.map((instrument) =>
        h.button
          .key(instrument.id)
          .class(
            "flex flex-col items-center justify-center gap-1 h-24 border-3 border-ink rounded-3xl shadow-hard-3 transition-transform duration-150 active:scale-95 motion-reduce:transition-none tall:h-[52px]",
            options.current === instrument.id && "z-1 scale-108 -rotate-3 shadow-picked",
            instrument.light ? "text-white" : "text-ink"
          )
          .attrs({
            type: "button",
            "aria-pressed": String(options.current === instrument.id),
            "aria-label": strings.instrumentNames[instrument.id],
            title: strings.instrumentNames[instrument.id]
          })
          .style({ background: instrument.color })
          .on("click", options.onPick(instrument.id))
          .children(
            h.svg
              .class("size-9 tall:size-8")
              .attrs({
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "2",
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                "aria-hidden": "true"
              })
              .children(h.path.attr("d", instrument.glyph)),
            h.span
              .class("font-display text-[0.85rem] leading-none text-center tall:hidden")
              .children(strings.instrumentNames[instrument.id])
          )
      )
    )
}

export const SoundPrompt = <M>(h: Html.H<M>, options: { readonly message: M }, text: Text) => {
  const strings = text.strings.games["music-painting"]
  return h.div
    .class(
      `absolute left-1/2 top-[5%] -translate-x-1/2 z-2 flex items-center gap-3 w-max max-w-[92%] py-2 pl-3 pr-2 ${ui.strip}`
    )
    .attr("role", "status")
    .children(
      h.span
        .class("grid place-items-center flex-none size-10 rounded-full bg-snow text-muted")
        .children(Icon(h, "soundOff")),
      h.span
        .class("flex flex-col min-w-0 leading-tight")
        .children(
          h.strong.class("font-display text-[1.05rem]").children(strings.soundOffTitle),
          h.span.class("text-muted text-[0.9rem] small:hidden").children(strings.soundOffBody)
        ),
      h.button
        .class(button("primary", "gap-1.5"), "min-h-12 flex-none font-display")
        .attrs({ type: "button", "aria-label": strings.turnSoundOn })
        .on("click", options.message)
        .children(Icon(h, "soundOn"), h.span.class("small:sr-only").children(strings.turnSoundOn))
    )
}
