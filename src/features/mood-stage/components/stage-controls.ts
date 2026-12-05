import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import {
  PadAction,
  PadActions,
  padSwatch,
  panelLabel,
  TileRow,
  ToggleTile
} from "../../../components/game-kit/pad-kit.ts"
import { AppConfig } from "../../../config.ts"
import { StagePalette, StarterPalette, TimeGradient } from "../../../constants/mood-stage.ts"
import { abilitiesAt, Harmonies, pickColor } from "../../../engine/mood-stage.ts"
import type { Harmony } from "../../../engine/mood-stage.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { MoodStageMessage } from "../mood-stage-message.ts"
import type { MoodStageModel } from "../mood-stage-message.ts"
import { DepthGlyph, HarmonyGlyph, LayerGlyph, StageView } from "./stage-art.ts"

type H = Html.H<MoodStageMessage>

const config = AppConfig.moodStage

const stringsOf = (text: Text) => text.strings.games["mood-stage"]

const paletteFor = (level: number): ReadonlyArray<string> =>
  abilitiesAt(level).palette === "starter" ? StarterPalette : StagePalette

const LayerTabs = (h: H, model: MoodStageModel, level: number, text: Text) => {
  const s = stringsOf(text)
  return TileRow(h, {
    label: s.colors,
    children: abilitiesAt(level).layers.map((layer) =>
      ToggleTile(h, {
        pressed: model.layer === layer,
        label: s.layers[layer],
        message: MoodStageMessage.PickedLayer({ layer }),
        children: [LayerGlyph(h, layer, pickColor(model.colors, layer))]
      }).key(layer)
    )
  })
}

const Palette = (h: H, model: MoodStageModel, level: number, text: Text) => {
  const current = pickColor(model.colors, model.layer)
  return h.div
    .class(
      "grid grid-cols-[repeat(auto-fill,48px)] gap-2 p-1 tall:grid-flow-col tall:grid-cols-none tall:grid-rows-[48px] tall:auto-cols-[48px] tall:overflow-x-auto tall:py-1.5 tall:px-1",
      ui.hideScrollbar
    )
    .attrs({ role: "group", "aria-label": stringsOf(text).colors })
    .children(
      paletteFor(level).map((color) =>
        h.button
          .key(color)
          .class(padSwatch, "active:scale-90", current === color && "z-1 scale-108 shadow-picked")
          .style({ background: color })
          .attrs({ type: "button", "aria-label": color, "aria-pressed": String(current === color) })
          .on("click", MoodStageMessage.PickedColor({ color }))
      )
    )
}

const TimeSlider = (h: H, model: MoodStageModel, text: Text) => {
  const s = stringsOf(text)
  return h.div.class("flex items-center gap-2").children(
    h.span
      .class("grid place-items-center flex-none size-11 rounded-full border-3 border-ink bg-sun")
      .attrs({ role: "img", "aria-label": s.day })
      .children(Icon(h, "sunny", "size-6")),
    h.input
      .class(
        "flex-1 min-w-0 h-12 m-0 appearance-none cursor-pointer rounded-full border-3 border-ink [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-11 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-card [&::-webkit-slider-thumb]:shadow-hard-2 [&::-moz-range-thumb]:size-10 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4 [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-card"
      )
      .style({ background: TimeGradient })
      .attrs({ type: "range", min: "0", max: "100", step: "1", "aria-label": s.time })
      .value(String(Math.round(model.time * 100)))
      .on("input", ({ value }) => MoodStageMessage.MovedTime({ time: Number(value) / 100 }))
      .on("change", ({ value }) => MoodStageMessage.ReleasedTime({ time: Number(value) / 100 })),
    h.span
      .class("grid place-items-center flex-none size-11 rounded-full border-3 border-ink bg-ink text-white")
      .attrs({ role: "img", "aria-label": s.night })
      .children(Icon(h, "moonlit", "size-6"))
  )
}

const HarmonyRow = (h: H, model: MoodStageModel, text: Text) => {
  const s = stringsOf(text)
  return TileRow(h, {
    label: s.harmony,
    children: [
      ...Harmonies.map((harmony: Harmony) =>
        ToggleTile(h, {
          pressed: model.harmony === harmony,
          label: s.harmonies[harmony],
          message: MoodStageMessage.PickedHarmony({ harmony }),
          children: [HarmonyGlyph(h, harmony, model.colors)]
        }).key(harmony)
      ),
      ToggleTile(h, {
        pressed: model.depth,
        label: s.depth,
        message: MoodStageMessage.ToggledDepth(),
        children: [DepthGlyph(h, model.colors)]
      }).key("depth")
    ]
  })
}

const StoryRow = (h: H, model: MoodStageModel, text: Text) => {
  const s = stringsOf(text)
  const playing = model.playing !== null
  return h.div
    .class("flex flex-col gap-2")
    .attrs({ role: "group", "aria-label": s.script })
    .children(
      h.span.class(panelLabel, "tall:hidden").children(s.script),
      h.div.class("flex items-center gap-2").children(
        Array.from({ length: config.scriptPanels }, (_, index) => {
          const look = model.script[index]
          return h.div
            .key(`panel-${index}-${look === undefined ? "empty" : "full"}`)
            .class(
              "relative flex-1 max-w-[76px] aspect-square overflow-hidden border-3 border-ink rounded-xl bg-snow",
              model.playing === index && "outline-4 outline-offset-2 outline-sun"
            )
            .attrs({ role: "img", "aria-label": fill(s.panel, { number: index + 1 }) })
            .onMount(animate(look === undefined ? "land" : "pop"))
            .children(
              look === undefined
                ? h.span
                    .class("grid place-items-center size-full font-display text-[1.3rem] text-muted")
                    .children(String(index + 1))
                : StageView(h, { look, id: `panel-sky-${index}`, label: fill(s.panel, { number: index + 1 }) })
            )
        }),
        h.button
          .class(`grid place-items-center flex-none size-13 ${ui.tile} disabled:opacity-40`, ui.press)
          .attrs({ type: "button", "aria-label": s.snap, title: s.snap })
          .disabled(playing)
          .on("click", MoodStageMessage.ClickedSnap())
          .children(Icon(h, "plus")),
        h.button
          .class(
            "grid place-items-center flex-none size-13 border-3 border-ink rounded-2xl shadow-hard-3 disabled:opacity-40",
            ui.press,
            playing ? "bg-pink text-white" : "bg-sky text-white"
          )
          .attrs({ type: "button", "aria-label": playing ? s.stop : s.play, title: playing ? s.stop : s.play })
          .disabled(model.script.length < 2 && !playing)
          .on("click", playing ? MoodStageMessage.ClickedStopStory() : MoodStageMessage.ClickedPlayStory())
          .children(Icon(h, playing ? "stop" : "play"))
      )
    )
}

export const StageControls = (h: H, model: MoodStageModel, level: number, text: Text) => {
  const s = stringsOf(text)
  const abilities = abilitiesAt(level)
  return [
    LayerTabs(h, model, level, text),
    Palette(h, model, level, text),
    TimeSlider(h, model, text),
    abilities.harmony && HarmonyRow(h, model, text),
    abilities.script && StoryRow(h, model, text),
    PadActions(h, [
      PadAction(h, { icon: "shuffle", label: s.newMood, message: MoodStageMessage.ClickedNewMood(), iconOnly: true }),
      PadAction(h, { icon: "grid", label: s.allScenes, message: MoodStageMessage.ClickedAllScenes(), iconOnly: true }),
      PadAction(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: MoodStageMessage.ClickedDone(),
        tone: "done",
        wide: true,
        glow: model.changes >= config.minChanges + 2
      })
    ]),
    model.notice !== null && h.p.class("m-0 text-muted").attr("role", "status").children(model.notice)
  ]
}
