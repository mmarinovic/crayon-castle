import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { DesignNames, findDesign } from "../../../constants/shape-mosaic.ts"
import type { DesignName } from "../../../constants/shape-mosaic.ts"
import { levelAt } from "../../../engine/staircase.ts"
import { designWindow, mosaicStage, piecePose, slotsOf, trayScaleOf } from "../../../engine/shape-mosaic.ts"
import type { MosaicBoard, MosaicPiece, MosaicStage, Pose } from "../../../engine/shape-mosaic.ts"
import { memoRecent } from "../../../engine/memo.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { TrackMosaicDrag } from "../../../board/gestures/piece-drag.ts"
import { OrientedLayout } from "../../../components/oriented.ts"
import { ShapeMosaicMessage } from "../shape-mosaic-message.ts"
import type { ShapeMosaicModel } from "../shape-mosaic-message.ts"
import { MosaicSceneView } from "./mosaic-scene.ts"
import type { ScenePiece } from "./mosaic-scene.ts"

const Game = "shape-mosaic" as const
const config = AppConfig.shapeMosaic

export type MosaicLevel = (typeof config.levels)[number]

export const levelOf = (level: number): MosaicLevel => levelAt(config.levels, level)

export const dealtLevel = (model: ShapeMosaicModel): MosaicLevel => levelOf(model.level ?? config.ladder.minLevel)

export const slotsFor = memoRecent(DesignNames.length, (name: DesignName): ReadonlyArray<Pose> =>
  slotsOf(findDesign(name)?.pieces ?? [])
)

export const isFree = (model: ShapeMosaicModel): boolean => model.phase === "free"

export const boardOf = (model: ShapeMosaicModel): MosaicBoard =>
  isFree(model)
    ? { mode: "free", slots: [], window: { x: 0, y: 0, w: config.freeBoard.w, h: config.freeBoard.h } }
    : {
        mode: dealtLevel(model).lines === "none" ? "region" : "slots",
        slots: slotsFor(model.design),
        window: designWindow(slotsFor(model.design), config.windowPad)
      }

export const stageOf = (model: ShapeMosaicModel, wide: boolean): MosaicStage =>
  mosaicStage(boardOf(model).window, model.cells, wide, config.trayFill)

export const selectedPiece = (model: ShapeMosaicModel): MosaicPiece | undefined =>
  model.pieces.find((piece) => piece.id === model.selected && piece.spot !== "placed")

export const designName = (text: Text, name: DesignName): string => text.strings.games[Game].designs[name]

const scenePieces = (
  model: ShapeMosaicModel,
  stage: MosaicStage,
  wide: boolean,
  text: Text
): ReadonlyArray<ScenePiece> => {
  const strings = text.strings.games[Game]
  const drag = model.drag !== null && model.drag.moved && model.drag.wide === wide ? model.drag : null
  return model.pieces.map((piece) => {
    const held = drag !== null && drag.id === piece.id
    const cell = stage.cells[piece.home] ?? { x: 0, y: 0 }
    const pose: Pose = held
      ? { ...piecePose(piece), x: drag.x + drag.dx, y: drag.y + drag.dy }
      : piece.spot === "tray"
        ? { ...piecePose(piece), x: cell.x, y: cell.y }
        : piecePose(piece)
    const name = strings.shapes[piece.shape]
    return {
      id: piece.id,
      pose,
      spot: held ? "held" : piece.spot,
      scale: !held && piece.spot === "tray" ? trayScaleOf(stage, piece.shape) : 1,
      glass: piece.glass,
      selected: model.selected === piece.id && piece.spot !== "placed" && model.phase !== "done",
      popKey: model.popped === piece.id && piece.spot === "placed" ? `pop-${model.pops}` : null,
      label:
        piece.spot === "placed" ? fill(strings.placedPiece, { shape: name }) : fill(strings.piece, { shape: name }),
      nudge: model.nudge === piece.id
    }
  })
}

export const Board = (h: Html.H<ShapeMosaicMessage>, model: ShapeMosaicModel, text: Text) => {
  const strings = text.strings.games[Game]
  const slots = isFree(model) ? [] : slotsFor(model.design)
  const lines = isFree(model) ? "free" : dealtLevel(model).lines
  const frame = (layout: "wide" | "tall") => {
    const wide = layout === "wide"
    const stage = stageOf(model, wide)
    return h.div
      .key(layout)
      .class("absolute inset-0", wide ? "tall:hidden" : "hidden tall:block")
      .children(
        MosaicSceneView(h, {
          layout,
          stage,
          slots,
          lines,
          hintSlot: model.hintSlot,
          pieces: scenePieces(model, stage, wide, text),
          glowing: model.phase === "done",
          label: strings.board,
          trayLabel: strings.tray
        }).onMount(
          TrackMosaicDrag({ board: `${layout}-${model.seed}-${model.phase}` }).pipe(
            Mount.map((gesture) =>
              gesture._tag === "Pressed"
                ? ShapeMosaicMessage.PressedPiece({ id: gesture.id, x: gesture.x, y: gesture.y, wide })
                : gesture._tag === "Dragged"
                  ? ShapeMosaicMessage.DraggedPiece({ x: gesture.x, y: gesture.y })
                  : ShapeMosaicMessage.ReleasedPiece({ x: gesture.x, y: gesture.y, moved: gesture.moved })
            )
          )
        )
      )
  }
  return h.div.class("relative flex-1 min-h-0 w-full").children(OrientedLayout(h, frame("wide"), frame("tall")))
}
