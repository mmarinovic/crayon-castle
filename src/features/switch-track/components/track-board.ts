import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { TrackPaintNames, TrackShapes } from "../../../constants/switch-track.ts"
import { acceptedTunnels, signOf, trackHelp } from "../../../engine/switch-track.ts"
import type { TrackCar, TrackTrain } from "../../../engine/switch-track.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { OrientedLayout } from "../../../components/oriented.ts"
import { SwitchTrackMessage } from "../switch-track-message.ts"
import type { SwitchTrackModel } from "../switch-track-message.ts"
import { TrackSceneView, trackGeometry } from "./track-scene.ts"

const Game = "switch-track" as const
const config = AppConfig.switchTrack

const carLabel = (text: Text, car: TrackCar): string => {
  const strings = text.strings.games[Game]
  return fill(strings.car, {
    color: strings.colors[TrackPaintNames[car.color] ?? "red"],
    shape: strings.shapes[TrackShapes[car.shape] ?? "circle"]
  })
}

const signLabel = (text: Text, car: TrackCar | null): string => {
  const strings = text.strings.games[Game]
  if (car === null) {
    return strings.signColor
  }
  if (car.ban !== null) {
    return strings.signBan
  }
  return car.rule === "color" ? strings.signColor : car.rule === "shape" ? strings.signShape : strings.signPattern
}

const TunnelButtons = (h: Html.H<SwitchTrackMessage>, wide: boolean, tunnels: number, enabled: boolean, text: Text) => {
  const g = trackGeometry(wide, tunnels)
  const spacing = tunnels > 1 ? (g.tunnelX[1] ?? 0) - (g.tunnelX[0] ?? 0) : g.archW * 2
  return g.tunnelX.map((x, index) =>
    h.button
      .key(`zone-${index}`)
      .class(
        "absolute top-0 rounded-4xl bg-transparent focus-visible:outline-4 focus-visible:outline-sky",
        enabled ? "cursor-pointer" : "pointer-events-none"
      )
      .style({
        left: `${(((x - spacing / 2) / g.width) * 100).toFixed(2)}%`,
        width: `${((spacing / g.width) * 100).toFixed(2)}%`,
        height: `${((g.junction.y / g.height) * 100).toFixed(2)}%`
      })
      .attrs({ type: "button", "aria-label": fill(text.strings.games[Game].tunnel, { number: index + 1 }) })
      .disabled(!enabled)
      .on("click", SwitchTrackMessage.ClickedTunnel({ tunnel: index }))
  )
}

export const TrackBoard = (
  h: Html.H<SwitchTrackMessage>,
  model: SwitchTrackModel,
  train: TrackTrain,
  rollMs: number,
  text: Text
) => {
  const playing = model.phase === "playing"
  const car = playing || model.phase === "done" ? (train.cars[model.car] ?? null) : null
  const sign = train.cars[model.car] ?? train.cars[0] ?? null
  const active = playing && (model.carState === "waiting" || model.carState === "arriving")
  const accepted = car === null ? [] : acceptedTunnels(train.tunnels, car)
  const { glow, hand } = trackHelp(accepted, {
    active,
    toddler: model.roundLevel <= config.toddlerHintLevels,
    car: model.car,
    carMistakes: model.carMistakes,
    hinted: model.hinted,
    slow: model.slow
  })
  const shown = model.phase === "done" ? null : car
  const scene = (layout: "wide" | "tall") =>
    TrackSceneView(h, {
      layout,
      tunnels: train.tunnels,
      car: shown,
      carKey: `car-${model.train}-${model.car}`,
      carState: model.carState,
      chosen: model.chosen,
      rollMs,
      rideMs: config.rideMs,
      bumpMs: config.bumpMs,
      sign,
      signKey: `${model.train}-${sign === null ? "none" : signOf(sign)}`,
      flipping: model.carState === "flipping",
      glow,
      hand,
      puff: model.puff === null ? null : { tunnel: model.puff, key: `puff-${model.train}-${model.car}` },
      label: `${text.strings.games[Game].stage} ${signLabel(text, sign)}.${shown === null ? "" : ` ${carLabel(text, shown)}.`}`
    })
  const frame = (layout: "wide" | "tall") => {
    const g = trackGeometry(layout === "wide", train.tunnels.length)
    return h.div
      .key(layout)
      .class(
        "relative overflow-hidden border-4 border-ink rounded-5xl shadow-hard-5 bg-card compact:rounded-3xl compact:shadow-hard-3",
        layout === "wide" ? "tall:hidden" : "hidden tall:block"
      )
      .style({
        aspectRatio: `${g.width} / ${g.height}`,
        width: `min(100cqw, calc(100cqh * ${(g.width / g.height).toFixed(4)}))`
      })
      .attrs({ "data-accepted": accepted.join(","), "data-state": model.carState })
      .children(scene(layout), TunnelButtons(h, layout === "wide", train.tunnels.length, active, text))
  }
  return h.div
    .class("relative flex-1 min-h-0 w-full grid place-items-center @container-size")
    .children(OrientedLayout(h, frame("wide"), frame("tall")))
}
