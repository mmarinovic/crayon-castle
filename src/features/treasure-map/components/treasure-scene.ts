import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { OrientedLayout } from "../../../components/oriented.ts"
import { AppConfig } from "../../../config.ts"
import { hintGlow, hintPoint, kindsIn, landmarkOf } from "../../../engine/treasure-map.ts"
import type { Search, TreasureLevel, TreasureRound } from "../../../engine/treasure-map.ts"
import type { Text } from "../../../i18n/text.ts"
import { TreasureMapMessage } from "../treasure-map-message.ts"
import type { TreasureMapModel } from "../treasure-map-message.ts"
import { GardenBoard, MapBoard, MapKey, gardenSize, turnedMapSize } from "./treasure-boards.ts"
import { cellLabel, thingNames } from "./treasure-words.ts"

type H = Html.H<TreasureMapMessage>

const config = AppConfig.treasureMap

export interface BoardState {
  readonly round: TreasureRound
  readonly level: TreasureLevel
  readonly model: TreasureMapModel
  readonly text: Text
}

const searching = (state: BoardState): Search | null => {
  const { model, level } = state
  return model.mode === "hide" || model.solved || model.phase !== "playing"
    ? null
    : { task: level.task, walked: model.walked, mistakes: model.mistakes, hints: model.hints }
}

const Garden = (h: H, state: BoardState, prefix: string) => {
  const { model, round, text } = state
  const hideMode = model.mode === "hide"
  const search = searching(state)
  const showChest =
    hideMode && model.hidden !== null && (model.step === "hide" || model.step === "mark" || model.step === "found")
  const chest = model.solved
    ? { cell: round.treasure, open: true }
    : showChest && model.hidden !== null
      ? { cell: model.hidden, open: model.step === "found" }
      : null
  const enabled =
    model.phase === "playing" &&
    !model.solved &&
    (!hideMode || model.step === "hide" || model.step === "mark" || model.step === "seek")
  return GardenBoard(h, {
    garden: round.garden,
    label: text.strings.games["treasure-map"].garden,
    cellLabel: (index) => cellLabel(text, round, index),
    onCell: (cell) => TreasureMapMessage.ClickedCell({ cell }),
    enabled,
    picks: model.picks,
    walked: !hideMode && state.level.task === "path" ? round.path.slice(0, model.walked) : [],
    glow:
      hideMode && model.step === "mark" && model.mistakes > 0 && model.hidden !== null
        ? [model.hidden]
        : search === null
          ? []
          : hintGlow(round, search, config),
    point: search === null ? null : hintPoint(round, search, config),
    chest,
    keyPrefix: `${prefix}-${model.round}`
  })
}

const TreasureMap = (h: H, state: BoardState, prefix: string) => {
  const { model, round, text, level } = state
  const hideMode = model.mode === "hide"
  const hintOn = !hideMode && !model.solved && model.hints > 0
  const landmark = landmarkOf(round)
  return MapBoard(h, {
    garden: round.garden,
    style: level.map,
    turn: round.turn,
    label: text.strings.games["treasure-map"].map,
    path: !hideMode && level.task === "path" ? round.path : [],
    cross: hideMode ? model.marked : round.treasure,
    glow: hintOn && landmark >= 0 ? [landmark] : [],
    gateGlow: (hintOn || model.mistakes > 0) && round.turn !== 0 && !hideMode,
    cellLabel: (index) => cellLabel(text, round, index),
    onCell: hideMode && model.step === "mark" ? (cell) => TreasureMapMessage.ClickedMapCell({ cell }) : null,
    keyPrefix: `${prefix}-${model.round}`
  })
}

const MapPanel = (h: H, state: BoardState, layout: "wide" | "tall") => {
  const { round, level, text } = state
  const outer = turnedMapSize(round.garden, round.turn)
  const aspect = (outer.width / outer.height).toFixed(4)
  const showKey = level.map === "symbol"
  const hideMarking = state.model.mode === "hide" && state.model.step === "mark"
  return h.div
    .class(
      "flex items-center justify-center gap-2 min-h-0 min-w-0",
      layout === "wide" ? "flex-col" : "flex-row",
      hideMarking && "motion-safe:animate-pulse"
    )
    .children(
      h.div
        .class("relative flex-none")
        .style({
          aspectRatio: `${outer.width} / ${outer.height}`,
          width:
            layout === "wide"
              ? `min(38cqw, calc((100cqh - ${showKey ? 96 : 8}px) * ${aspect}))`
              : `min(${showKey ? 62 : 92}cqw, calc(36cqh * ${aspect}))`
        })
        .children(
          TreasureMap(h, state, layout),
          round.turn !== 0 &&
            h.span
              .class(
                "absolute -top-2 -right-2 grid place-items-center size-9 border-2 border-ink rounded-full bg-sun shadow-hard-2"
              )
              .attrs({ role: "img", "aria-label": text.strings.games["treasure-map"].turned })
              .children(Icon(h, "spinRight", "size-5"))
        ),
      showKey &&
        MapKey(h, {
          kinds: kindsIn(round.garden),
          names: (kind) => thingNames(text, kind).name,
          label: text.strings.games["treasure-map"].key,
          row: layout === "wide"
        })
    )
}

export const TreasureScene = (h: H, state: BoardState) => {
  const size = gardenSize(state.round.garden)
  const aspect = (size.width / size.height).toFixed(4)
  const frame = (layout: "wide" | "tall") =>
    h.div
      .key(layout)
      .class(
        "size-full items-center justify-center gap-4",
        layout === "wide" ? "flex flex-row tall:hidden" : "hidden tall:flex flex-col gap-2"
      )
      .children(
        h.div
          .class("relative flex-none")
          .style({
            aspectRatio: `${size.width} / ${size.height}`,
            width: layout === "wide" ? `min(58cqw, calc(100cqh * ${aspect}))` : `min(100cqw, calc(60cqh * ${aspect}))`
          })
          .children(Garden(h, state, layout)),
        MapPanel(h, state, layout)
      )
  return h.div
    .class("relative flex-1 min-h-0 w-full @container-size")
    .children(OrientedLayout(h, frame("wide"), frame("tall")))
}
