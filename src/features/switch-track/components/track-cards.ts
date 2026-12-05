import type { Html } from "@effect/ui/html"
import { Icon, IconPaths } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { TrackPaints } from "../../../constants/switch-track.ts"
import { trainStars } from "../../../engine/switch-track.ts"
import type { TrackTrain } from "../../../engine/switch-track.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { SwitchTrackMessage } from "../switch-track-message.ts"
import type { SwitchTrackModel } from "../switch-track-message.ts"

const Game = "switch-track" as const
const config = AppConfig.switchTrack
const MaxLevel = config.levels.length

const CarTrail = (h: Html.H<SwitchTrackMessage>, model: SwitchTrackModel, train: TrackTrain, text: Text) => {
  const left = model.phase === "done" ? 0 : train.cars.length - model.car
  return h.div
    .class("flex flex-wrap items-center justify-end gap-1 min-w-0")
    .attrs({ role: "img", "aria-label": plural(text, text.strings.games[Game].carsLeft, left) })
    .children(
      train.cars.map((car, index) => {
        const done = model.phase === "done" || index < model.car
        const current = model.phase === "playing" && index === model.car
        return h.span
          .key(`trail-${model.train}-${index}`)
          .class(
            "h-4 rounded-[5px] border-2 border-ink transition-all duration-300 motion-reduce:transition-none compact:h-3.5",
            current ? "w-7 bg-sun compact:w-5" : "w-4 compact:w-3",
            done ? "" : current ? "" : "bg-card"
          )
          .style(done ? { background: TrackPaints[car.color] ?? "" } : {})
      })
    )
}

export const StatusBar = (
  h: Html.H<SwitchTrackMessage>,
  model: SwitchTrackModel,
  level: number,
  train: TrackTrain,
  text: Text
) =>
  h.div
    .class(ui.statusBar)
    .children(
      h.div
        .class("flex items-center gap-2 flex-none")
        .children(
          Icon(h, "train", "flex-none size-6 compact:size-5"),
          LevelMeter(h, { look: "pips", level, max: MaxLevel, label: fill(text.strings.games[Game].level, { level }) })
        ),
      CarTrail(h, model, train, text)
    )

export const ReadyCard = (h: Html.H<SwitchTrackMessage>, text: Text) =>
  h.div.class("absolute inset-0 z-10 grid place-items-center bg-ink/25 rounded-5xl").children(
    h.div
      .class(
        `flex flex-col items-center gap-3 w-[min(380px,calc(100%-24px))] p-5 ${ui.popup} motion-safe:animate-swirl compact:p-4`
      )
      .children(
        h.button
          .class(
            ui.press,
            "grid place-items-center size-28 border-4 border-ink rounded-full bg-sun shadow-hard-5 motion-safe:animate-[bounce_1.4s_ease-in-out_infinite] compact:size-24"
          )
          .attrs({ type: "button", "aria-label": text.strings.games[Game].play })
          .on("click", SwitchTrackMessage.ClickedPlay())
          .children(Icon(h, "play", "size-14 translate-x-1 compact:size-12")),
        h.p
          .class("m-0 font-display text-[1.6rem] leading-none compact:text-[1.35rem]")
          .children(text.strings.games[Game].play),
        h.p
          .class(
            "m-0 inline-flex items-center gap-2 px-3 py-1.5 border-2 border-ink rounded-full bg-butter text-[0.95rem] text-center text-balance compact:text-[0.85rem]"
          )
          .children(Icon(h, "eye", "flex-none size-5"), text.strings.games[Game].intro)
      )
  )

const Stars = (h: Html.H<SwitchTrackMessage>, count: number) =>
  h.div
    .class("flex items-end gap-2")
    .attr("aria-hidden", "true")
    .children(
      [0, 1, 2].map((index) =>
        h.span
          .key(`star-${index}`)
          .class(
            "grid place-items-center border-3 border-ink rounded-full shadow-hard-3 motion-safe:animate-swirl",
            index === 1 ? "size-16 compact:size-14" : "size-12 compact:size-11",
            index < count ? "bg-sun" : "bg-snow"
          )
          .style({ animationDelay: `${index * 140}ms` })
          .children(
            h.svg
              .class(index === 1 ? "size-10" : "size-7", index < count ? "fill-white" : "fill-transparent")
              .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
              .children(
                h.path.attrs({
                  d: IconPaths.sticker,
                  stroke: "currentColor",
                  "stroke-width": "2.2",
                  "stroke-linejoin": "round"
                })
              )
          )
      )
    )

export const DoneCard = (h: Html.H<SwitchTrackMessage>, model: SwitchTrackModel, text: Text) =>
  FinishCard(h, {
    look: "bottom",
    title: text.strings.games[Game].won,
    actions: [
      h.div
        .key("stars")
        .class("basis-full flex flex-col items-center gap-2")
        .children(
          Stars(h, trainStars(model.mistakes, config.starMistakes)),
          model.change === "up" &&
            h.span
              .class(
                "inline-flex items-center gap-1.5 px-3 py-1 border-3 border-ink rounded-full bg-mint font-display text-[1.15rem] motion-safe:animate-bounce"
              )
              .children(Icon(h, "steps", "size-5"), text.strings.games[Game].levelUp)
        ),
      BigButton(h, {
        icon: "train",
        label: text.strings.games[Game].next,
        message: SwitchTrackMessage.ClickedNext(),
        tone: "primary"
      }),
      BigButton(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: SwitchTrackMessage.ClickedBack(),
        tone: "done"
      })
    ]
  })
