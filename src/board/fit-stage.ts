import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { fitAspect, stageResolution } from "../engine/magic-brushes.ts"
import type { Resolution } from "../engine/magic-brushes.ts"

export interface StageShape {
  readonly minAspect: number
  readonly maxAspect: number
}

export const FreeStage: StageShape = AppConfig.padStage

export const SquareStage: StageShape = { minAspect: 1, maxAspect: 1 }

export const pinStage = (host: HTMLElement, shape: StageShape): Resolution => {
  const frame = host.parentElement ?? host
  const room = frame.parentElement ?? frame
  const inset = AppConfig.padStage.inset
  const aspect = fitAspect(
    Math.max(1, room.clientWidth - inset),
    Math.max(1, room.clientHeight - inset),
    shape.minAspect,
    shape.maxAspect
  )
  frame.style.aspectRatio = String(aspect)
  frame.style.width = `min(100cqw - ${inset}px, calc((100cqh - ${inset}px) * ${aspect}))`
  return stageResolution(
    host.clientWidth,
    host.clientHeight,
    globalThis.devicePixelRatio || 1,
    AppConfig.canvasSize,
    AppConfig.canvasMaxSize
  )
}

export const untilPlaced = (host: HTMLElement): Effect.Effect<void> =>
  Effect.callback<void>((resume) => {
    let handle = 0
    const check = () => {
      if (host.isConnected) {
        resume(Effect.void)
      } else {
        handle = requestAnimationFrame(check)
      }
    }
    check()
    return Effect.sync(() => cancelAnimationFrame(handle))
  })
