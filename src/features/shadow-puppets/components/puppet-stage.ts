import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { TrackStageDrag } from "../../../board/gestures/stage-drag.ts"
import {
  blockedMark,
  castShadow,
  goalOf,
  lampAt,
  lampPoint,
  poseAt,
  puppetPoint
} from "../../../engine/shadow-puppets.ts"
import type { Challenge, Grab, Scene } from "../../../engine/shadow-puppets.ts"
import type { Point } from "../../../engine/geometry.ts"
import type { Text } from "../../../i18n/text.ts"
import {
  Game,
  ShadowPuppetsMessage,
  arenaOf,
  canMove,
  config,
  lookOf,
  outlineOf,
  partsOf,
  sceneOf
} from "../shadow-puppets-message.ts"
import type { Layout, ShadowPuppetsModel } from "../shadow-puppets-message.ts"
import { ChoiceButtons } from "./choice-buttons.ts"
import { StageScene } from "./stage-scene.ts"
import type { SceneLamp } from "./stage-scene.ts"

const grabName = (grab: Grab | null): string =>
  grab === null ? "" : grab._tag === "Puppet" ? "puppet" : `lamp-${grab.index}`

const markOf = (
  layout: Layout,
  scene: Scene,
  model: ShadowPuppetsModel,
  challenge: Challenge | null
): { at: Point; done: boolean } | null => {
  if (challenge === null || challenge.kind !== "color") {
    return null
  }
  const lamp = scene.lamps[challenge.blocked]
  if (lamp === undefined) {
    return null
  }
  return {
    at: blockedMark(arenaOf(layout), lamp, scene.pose, outlineOf(model.puppet, layout), config.mark),
    done: model.answer !== null
  }
}

export const PuppetStage = (
  h: Html.H<ShadowPuppetsMessage>,
  model: ShadowPuppetsModel,
  challenge: Challenge | null,
  text: Text,
  layout: Layout
) => {
  const { stage, limits } = arenaOf(layout)
  const scene = sceneOf(model, challenge)
  const parts = partsOf(model.puppet, layout)
  const look = lookOf(model.puppet)
  const playing = model.phase === "playing" && challenge !== null
  const lamps: ReadonlyArray<SceneLamp> = scene.lamps.map((lamp) => ({
    lamp: lampAt(stage, limits, lamp),
    light: lamp.light
  }))
  const target =
    playing && challenge.target !== null
      ? (() => {
          const lamp = lampAt(stage, limits, challenge.target.lamp)
          const pose = poseAt(stage, limits, challenge.target.pose)
          return parts.map((part) => castShadow(stage, lamp, pose, part))
        })()
      : null
  const helped = playing && !model.solved && (model.hinted || (model.slow && model.level !== null && model.level <= 2))
  const ghostLamp =
    playing && challenge.toLamp !== null && model.answer === null
      ? lampAt(stage, limits, challenge.toLamp)
      : helped && challenge.target !== null
        ? lampAt(stage, limits, challenge.target.lamp)
        : null
  const ghostPose =
    playing && challenge.toPose !== null && model.answer === null
      ? poseAt(stage, limits, challenge.toPose)
      : helped && challenge.target !== null && challenge.move === "all"
        ? poseAt(stage, limits, challenge.target.pose)
        : helped && challenge.kind === "giant"
          ? poseAt(stage, limits, { x: model.pose.x, depth: 1 })
          : helped && challenge.kind === "tiny"
            ? poseAt(stage, limits, { x: model.pose.x, depth: 0 })
            : null
  const movable = canMove(model, challenge)
  const lampFirst = model.phase === "show" || (playing && challenge.kind === "match")
  return h.div
    .key(layout)
    .class(
      "relative",
      layout === "wide" ? "tall:hidden" : "hidden tall:block",
      model.grab !== null ? "cursor-grabbing" : movable.lamp || movable.puppet ? "cursor-grab" : ""
    )
    .style({
      aspectRatio: `${stage.width} / ${stage.height}`,
      width: `min(100cqw, calc(100cqh * ${(stage.width / stage.height).toFixed(4)}))`
    })
    .attrs({
      "data-layout": layout,
      "data-grab": grabName(model.grab),
      "data-solved": String(model.solved),
      "data-goal":
        playing && challenge.target !== null
          ? (() => {
              const lamp = lampPoint(stage, lampAt(stage, limits, challenge.target.lamp))
              const feet = puppetPoint(stage, poseAt(stage, limits, challenge.target.pose), { x: 0, y: 0 })
              return [lamp.x, lamp.y, feet.x, feet.y].map((value) => value.toFixed(1)).join(",")
            })()
          : ""
    })
    .onMount(
      TrackStageDrag({ layout }).pipe(
        Mount.map((gesture) =>
          gesture._tag === "Pressed"
            ? ShadowPuppetsMessage.PressedStage({ x: gesture.x, y: gesture.y, layout })
            : gesture._tag === "Dragged"
              ? ShadowPuppetsMessage.DraggedStage({ x: gesture.x, y: gesture.y, layout })
              : ShadowPuppetsMessage.ReleasedStage()
        )
      )
    )
    .children(
      StageScene(h, {
        layout,
        stage,
        lamps,
        pose: poseAt(stage, limits, scene.pose),
        look,
        parts,
        scale: config.puppetScale[layout],
        target,
        goal: playing ? goalOf(arenaOf(layout), challenge, outlineOf(model.puppet, layout), config) : null,
        ghostLamp,
        ghostPose,
        mark: markOf(layout, scene, model, challenge),
        grabbedLamp: model.grab?._tag === "Lamp" ? model.grab.index : null,
        glowLamp: !model.solved && model.grab === null && movable.lamp && lampFirst && model.lamps.length === 1,
        glowPuppet: !model.solved && model.grab === null && movable.puppet && !lampFirst && playing,
        label: text.strings.games[Game].stage
      }),
      playing && ChoiceButtons(h, model.answer, challenge, text)
    )
}
