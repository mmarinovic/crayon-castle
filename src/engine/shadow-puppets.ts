import { randomInt, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"
import type { Point } from "./geometry.ts"

export interface Stage {
  readonly width: number
  readonly height: number
  readonly wallBase: number
  readonly lampDepth: number
}

export interface Lamp {
  readonly x: number
  readonly height: number
}

export interface Pose {
  readonly x: number
  readonly depth: number
}

export interface Limits {
  readonly lampLow: number
  readonly lampHigh: number
  readonly near: number
  readonly far: number
  readonly side: number
}

type Surface = "wall" | "floor"

export interface Cast {
  readonly x: number
  readonly y: number
  readonly surface: Surface
}

export interface Box {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

export const densify = (outline: ReadonlyArray<Point>, step: number): ReadonlyArray<Point> =>
  outline.flatMap((point, index) => {
    const next = outline[(index + 1) % outline.length] ?? point
    const pieces = Math.max(1, Math.ceil(Math.hypot(next.x - point.x, next.y - point.y) / step))
    return Array.from({ length: pieces }, (_, piece) => ({
      x: point.x + ((next.x - point.x) * piece) / pieces,
      y: point.y + ((next.y - point.y) * piece) / pieces
    }))
  })

export type Part =
  | {
      readonly kind: "ellipse"
      readonly cx: number
      readonly cy: number
      readonly rx: number
      readonly ry: number
      readonly turn: number
    }
  | { readonly kind: "poly"; readonly points: ReadonlyArray<Point> }

export const partOutline = (part: Part, step: number): ReadonlyArray<Point> => {
  if (part.kind === "poly") {
    return densify(part.points, step)
  }
  const around = Math.PI * (3 * (part.rx + part.ry) - Math.sqrt((3 * part.rx + part.ry) * (part.rx + 3 * part.ry)))
  const count = Math.max(12, Math.ceil(around / step))
  const angle = (part.turn * Math.PI) / 180
  return Array.from({ length: count }, (_, index) => {
    const t = (index / count) * Math.PI * 2
    const x = Math.cos(t) * part.rx
    const y = Math.sin(t) * part.ry
    return {
      x: part.cx + x * Math.cos(angle) - y * Math.sin(angle),
      y: part.cy + x * Math.sin(angle) + y * Math.cos(angle)
    }
  })
}

export const scalePoints = (points: ReadonlyArray<Point>, scale: number): ReadonlyArray<Point> =>
  points.map((point) => ({ x: point.x * scale, y: point.y * scale }))

export const lampNorm = (stage: Stage, limits: Limits, lamp: Lamp): Lamp => ({
  x: (lamp.x - limits.side) / (stage.width - 2 * limits.side),
  height: (lamp.height - limits.lampLow) / (limits.lampHigh - limits.lampLow)
})

export const lampAt = (stage: Stage, limits: Limits, lamp: Lamp): Lamp => ({
  x: limits.side + clamp(lamp.x, 0, 1) * (stage.width - 2 * limits.side),
  height: limits.lampLow + clamp(lamp.height, 0, 1) * (limits.lampHigh - limits.lampLow)
})

export const poseNorm = (stage: Stage, limits: Limits, pose: Pose): Pose => ({
  x: (pose.x - limits.side) / (stage.width - 2 * limits.side),
  depth: (pose.depth - limits.near) / (limits.far - limits.near)
})

export const poseAt = (stage: Stage, limits: Limits, pose: Pose): Pose => ({
  x: limits.side + clamp(pose.x, 0, 1) * (stage.width - 2 * limits.side),
  depth: limits.near + clamp(pose.depth, 0, 1) * (limits.far - limits.near)
})

export const wallScale = (stage: Stage, pose: Pose): number => stage.lampDepth / (stage.lampDepth - pose.depth)

export const castPoint = (stage: Stage, lamp: Lamp, pose: Pose, local: Point): Cast => {
  const px = pose.x + local.x
  const py = local.y
  const toWall = stage.lampDepth / (stage.lampDepth - pose.depth)
  const toFloor = py < lamp.height ? lamp.height / (lamp.height - py) : Number.POSITIVE_INFINITY
  if (toFloor < toWall) {
    const x = lamp.x + (px - lamp.x) * toFloor
    const z = stage.lampDepth + (pose.depth - stage.lampDepth) * toFloor
    return { x, y: stage.wallBase + z, surface: "floor" }
  }
  const x = lamp.x + (px - lamp.x) * toWall
  const y = lamp.height + (py - lamp.height) * toWall
  return { x, y: stage.wallBase - y, surface: "wall" }
}

export const castShadow = (stage: Stage, lamp: Lamp, pose: Pose, outline: ReadonlyArray<Point>): ReadonlyArray<Cast> =>
  outline.map((point) => castPoint(stage, lamp, pose, point))

export const puppetPoint = (stage: Stage, pose: Pose, local: Point): Point => ({
  x: pose.x + local.x,
  y: stage.wallBase + pose.depth - local.y
})

export const lampPoint = (stage: Stage, lamp: Lamp): Point => ({
  x: lamp.x,
  y: stage.wallBase + stage.lampDepth - lamp.height
})

export const lampFrom = (stage: Stage, point: Point, limits: Limits): Lamp => ({
  x: clamp(point.x, limits.side, stage.width - limits.side),
  height: clamp(stage.wallBase + stage.lampDepth - point.y, limits.lampLow, limits.lampHigh)
})

export const poseFrom = (stage: Stage, feet: Point, limits: Limits): Pose => ({
  x: clamp(feet.x, limits.side, stage.width - limits.side),
  depth: clamp(feet.y - stage.wallBase, limits.near, limits.far)
})

export const boxOf = (points: ReadonlyArray<Point>): Box =>
  points.reduce<Box>(
    (box, point) => ({
      left: Math.min(box.left, point.x),
      right: Math.max(box.right, point.x),
      top: Math.min(box.top, point.y),
      bottom: Math.max(box.bottom, point.y)
    }),
    {
      left: Number.POSITIVE_INFINITY,
      right: Number.NEGATIVE_INFINITY,
      top: Number.POSITIVE_INFINITY,
      bottom: Number.NEGATIVE_INFINITY
    }
  )

export const tallness = (points: ReadonlyArray<Point>): number => {
  const box = boxOf(points)
  return points.length === 0 ? 0 : box.bottom - box.top
}

const centerX = (points: ReadonlyArray<Point>): number =>
  points.length === 0 ? 0 : points.reduce((sum, point) => sum + point.x, 0) / points.length

export const matchError = (shadow: ReadonlyArray<Point>, target: ReadonlyArray<Point>): number => {
  if (shadow.length === 0 || shadow.length !== target.length) {
    return Number.POSITIVE_INFINITY
  }
  const size = Math.max(1, tallness(target))
  const total = shadow.reduce((sum, point, index) => {
    const other = target[index] ?? point
    return sum + Math.hypot(point.x - other.x, point.y - other.y)
  }, 0)
  return total / shadow.length / size
}

export const isMatch = (shadow: ReadonlyArray<Point>, target: ReadonlyArray<Point>, tolerance: number): boolean =>
  matchError(shadow, target) <= tolerance

export type Side = "left" | "right"

export const shadowSide = (stage: Stage, lamp: Lamp, pose: Pose, outline: ReadonlyArray<Point>): Side =>
  centerX(castShadow(stage, lamp, pose, outline)) < pose.x ? "left" : "right"

export const Red = 1
export const Green = 2
export const Blue = 4
export const White = 7

export const mixLight = (lights: ReadonlyArray<number>): number => lights.reduce((bits, light) => bits | light, 0)

export const shadowLight = (lamps: ReadonlyArray<number>, blocked: number): number =>
  mixLight(lamps.filter((_, index) => index !== blocked))

export type Size = "bigger" | "smaller"

export const sizeChange = (stage: Stage, from: Pose, to: Pose): Size =>
  wallScale(stage, to) >= wallScale(stage, from) ? "bigger" : "smaller"

export interface SideQuestion {
  readonly from: Lamp
  readonly to: Lamp
  readonly answer: Side
}

export const dealSideQuestion = (
  stage: Stage,
  pose: Pose,
  limits: Limits,
  outline: ReadonlyArray<Point>,
  random: Random
): SideQuestion => {
  const startLeft = random() < 0.5
  const offset = (stage.width / 2 - limits.side) * (0.45 + random() * 0.4)
  const height = randomInt(random, Math.round(limits.lampLow * 2), Math.round(limits.lampHigh * 0.7))
  const from: Lamp = { x: pose.x + (startLeft ? -offset : offset), height }
  const to: Lamp = { x: pose.x + (startLeft ? offset : -offset), height }
  return { from, to, answer: shadowSide(stage, to, pose, outline) }
}

export interface SizeQuestion {
  readonly from: Pose
  readonly to: Pose
  readonly answer: Size
}

export const dealSizeQuestion = (stage: Stage, x: number, limits: Limits, random: Random): SizeQuestion => {
  const near = limits.near + (limits.far - limits.near) * 0.15
  const far = limits.far - (limits.far - limits.near) * 0.1
  const toLamp = random() < 0.5
  const from: Pose = { x, depth: toLamp ? near : far }
  const to: Pose = { x, depth: toLamp ? far : near }
  return { from, to, answer: sizeChange(stage, from, to) }
}

export interface MatchTarget {
  readonly lamp: Lamp
  readonly pose: Pose
}

export type MatchMove = "lampSide" | "lamp" | "all"

export const dealMatch = (
  stage: Stage,
  start: MatchTarget,
  move: MatchMove,
  limits: Limits,
  random: Random
): MatchTarget => {
  const span = stage.width / 2 - limits.side
  const lampX = clamp(
    start.lamp.x + (random() < 0.5 ? -1 : 1) * span * (0.5 + random() * 0.5),
    limits.side,
    stage.width - limits.side
  )
  const height =
    move === "lampSide"
      ? start.lamp.height
      : limits.lampLow + (limits.lampHigh - limits.lampLow) * (0.02 + random() * 0.18)
  const depth =
    move === "all"
      ? start.pose.depth > (limits.near + limits.far) / 2
        ? limits.near + (limits.far - limits.near) * random() * 0.3
        : limits.far - (limits.far - limits.near) * random() * 0.3
      : start.pose.depth
  return { lamp: { x: lampX, height }, pose: { x: start.pose.x, depth } }
}

export type ChallengeKind = "giant" | "tiny" | "side" | "size" | "match" | "color"

export interface ChallengeSpec {
  readonly kind: ChallengeKind
  readonly move: MatchMove
  readonly tolerance: number
  readonly lamps: number
}

export interface ColorLamp extends Lamp {
  readonly light: number
}

export interface Placed {
  readonly lamp: Lamp
  readonly pose: Pose
}

export interface Challenge {
  readonly kind: ChallengeKind
  readonly move: MatchMove
  readonly tolerance: number
  readonly lamps: ReadonlyArray<ColorLamp>
  readonly pose: Pose
  readonly toLamp: Lamp | null
  readonly toPose: Pose | null
  readonly target: Placed | null
  readonly answer: string
  readonly choices: ReadonlyArray<string>
  readonly blocked: number
}

export interface ChallengeRules {
  readonly giant: Placed
  readonly tiny: Placed
  readonly sidePose: Pose
  readonly size: { readonly spots: readonly [number, number]; readonly height: number }
  readonly match: {
    readonly spots: readonly [number, number]
    readonly height: number
    readonly poseX: number
    readonly depthAll: number
    readonly depth: number
  }
  readonly color: {
    readonly pairs: ReadonlyArray<ReadonlyArray<number>>
    readonly trio: ReadonlyArray<number>
    readonly pairSpots: ReadonlyArray<number>
    readonly trioSpots: ReadonlyArray<number>
    readonly height: number
    readonly pairPose: Pose
    readonly trioPose: Pose
  }
}

export interface Arena {
  readonly stage: Stage
  readonly limits: Limits
}

const pick = (random: Random, pair: readonly [number, number]): number => (random() < 0.5 ? pair[0] : pair[1])

export const dealChallenge = (
  spec: ChallengeSpec,
  arena: Arena,
  outline: ReadonlyArray<Point>,
  rules: ChallengeRules,
  random: Random
): Challenge => {
  const { stage, limits } = arena
  const base = {
    kind: spec.kind,
    move: spec.move,
    tolerance: spec.tolerance,
    toLamp: null,
    toPose: null,
    target: null,
    answer: "",
    choices: [],
    blocked: 0
  }
  switch (spec.kind) {
    case "giant":
    case "tiny": {
      const start = rules[spec.kind]
      return { ...base, lamps: [{ ...start.lamp, light: White }], pose: start.pose }
    }
    case "side": {
      const pose = poseAt(stage, limits, rules.sidePose)
      const question = dealSideQuestion(stage, pose, limits, outline, random)
      return {
        ...base,
        lamps: [{ ...lampNorm(stage, limits, question.from), light: White }],
        pose: rules.sidePose,
        toLamp: lampNorm(stage, limits, question.to),
        answer: question.answer,
        choices: ["left", "right"]
      }
    }
    case "size": {
      const question = dealSizeQuestion(stage, stage.width / 2, limits, random)
      return {
        ...base,
        lamps: [{ x: pick(random, rules.size.spots), height: rules.size.height, light: White }],
        pose: poseNorm(stage, limits, question.from),
        toPose: poseNorm(stage, limits, question.to),
        answer: question.answer,
        choices: ["bigger", "smaller"]
      }
    }
    case "match": {
      const startLamp: Lamp = { x: pick(random, rules.match.spots), height: rules.match.height }
      const startPose: Pose = {
        x: rules.match.poseX,
        depth: spec.move === "all" ? rules.match.depthAll : rules.match.depth
      }
      const target = dealMatch(
        stage,
        { lamp: lampAt(stage, limits, startLamp), pose: poseAt(stage, limits, startPose) },
        spec.move,
        limits,
        random
      )
      return {
        ...base,
        lamps: [{ ...startLamp, light: White }],
        pose: startPose,
        target: { lamp: lampNorm(stage, limits, target.lamp), pose: poseNorm(stage, limits, target.pose) }
      }
    }
    case "color": {
      const { color } = rules
      const lights =
        spec.lamps >= 3 ? color.trio : (color.pairs[randomInt(random, 0, color.pairs.length - 1)] ?? [Red, Green])
      const three = lights.length >= 3
      const spots = three ? color.trioSpots : color.pairSpots
      const lamps = lights.map((light, index) => ({ x: spots[index] ?? 0.5, height: color.height, light }))
      const blocked = three ? (random() < 0.5 ? 0 : 2) : randomInt(random, 0, 1)
      const answer = shadowLight(lights, blocked)
      const other = three ? White : 0
      const choices = shuffle([answer, lights[blocked] ?? Red, other], random).map(String)
      return {
        ...base,
        lamps,
        pose: three ? color.trioPose : color.pairPose,
        answer: String(answer),
        choices,
        blocked
      }
    }
  }
}

export const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

const mixNumber = (from: number, to: number, t: number): number => from + (to - from) * t

export interface Scene {
  readonly lamps: ReadonlyArray<ColorLamp>
  readonly pose: Pose
}

export const glideScene = (scene: Scene, challenge: Challenge, progress: number): Scene => {
  const t = easeInOut(Math.min(1, progress))
  const { toLamp, toPose } = challenge
  return {
    lamps: scene.lamps.map((lamp, index) =>
      toLamp !== null && index === 0
        ? { ...lamp, x: mixNumber(lamp.x, toLamp.x, t), height: mixNumber(lamp.height, toLamp.height, t) }
        : lamp
    ),
    pose:
      toPose === null
        ? scene.pose
        : { x: mixNumber(scene.pose.x, toPose.x, t), depth: mixNumber(scene.pose.depth, toPose.depth, t) }
  }
}

export const shadowOf = (arena: Arena, lamp: Lamp, pose: Pose, outline: ReadonlyArray<Point>): ReadonlyArray<Point> =>
  castShadow(arena.stage, lampAt(arena.stage, arena.limits, lamp), poseAt(arena.stage, arena.limits, pose), outline)

export interface Goal {
  readonly y: number
  readonly kind: "giant" | "tiny"
}

export interface GoalRules {
  readonly giantDepth: number
  readonly tinyHeight: number
}

const giantGoal = (arena: Arena, challenge: Challenge, outline: ReadonlyArray<Point>, rules: GoalRules): number => {
  const lamp = challenge.lamps[0]
  return lamp === undefined
    ? arena.stage.wallBase / 2
    : boxOf(shadowOf(arena, lamp, { x: challenge.pose.x, depth: rules.giantDepth }, outline)).top
}

export const goalOf = (
  arena: Arena,
  challenge: Challenge,
  outline: ReadonlyArray<Point>,
  rules: GoalRules
): Goal | null =>
  challenge.kind === "giant"
    ? { y: giantGoal(arena, challenge, outline, rules), kind: "giant" }
    : challenge.kind === "tiny"
      ? { y: arena.stage.wallBase - boxOf(outline).bottom * rules.tinyHeight, kind: "tiny" }
      : null

export interface ReachRules extends GoalRules {
  readonly seenMargin: number
}

export const reached = (
  arena: Arena,
  scene: Scene,
  outline: ReadonlyArray<Point>,
  challenge: Challenge,
  rules: ReachRules
): boolean => {
  const lamp = scene.lamps[0]
  if (lamp === undefined) {
    return false
  }
  const shadow = shadowOf(arena, lamp, scene.pose, outline)
  const width = arena.stage.width
  const seen = shadow.filter(
    (point) => point.x >= width * rules.seenMargin && point.x <= width * (1 - rules.seenMargin)
  )
  const goal = goalOf(arena, challenge, outline, rules)
  switch (challenge.kind) {
    case "giant":
      return goal !== null && seen.length > 0 && boxOf(seen).top <= goal.y
    case "tiny":
      return goal !== null && seen.length === shadow.length && boxOf(shadow).top >= goal.y
    case "match":
      return (
        challenge.target !== null &&
        isMatch(shadow, shadowOf(arena, challenge.target.lamp, challenge.target.pose, outline), challenge.tolerance)
      )
    default:
      return false
  }
}

export interface Movable {
  readonly lamp: boolean
  readonly puppet: boolean
}

export type StageMode = "show" | "active" | "idle"

export const movable = (mode: StageMode, challenge: Challenge | null): Movable => {
  if (mode === "show") {
    return { lamp: true, puppet: true }
  }
  if (mode === "idle" || challenge === null) {
    return { lamp: false, puppet: false }
  }
  switch (challenge.kind) {
    case "giant":
    case "tiny":
      return { lamp: true, puppet: true }
    case "match":
      return { lamp: true, puppet: challenge.move === "all" }
    default:
      return { lamp: false, puppet: false }
  }
}

export type Grab =
  | { readonly _tag: "Lamp"; readonly index: number; readonly dx: number; readonly dy: number }
  | { readonly _tag: "Puppet"; readonly dx: number; readonly dy: number }

export interface Hold {
  readonly grab: Grab
  readonly jump: boolean
}

export interface GrabRules {
  readonly grabPad: number
  readonly grabRadius: number
}

export const grabAt = (
  arena: Arena,
  scene: Scene,
  outline: ReadonlyArray<Point>,
  allowed: Movable,
  at: Point,
  rules: GrabRules
): Hold | null => {
  const { stage, limits } = arena
  const pose = poseAt(stage, limits, scene.pose)
  const box = boxOf(outline.map((point) => puppetPoint(stage, pose, point)))
  const pad = rules.grabPad
  const onPuppet =
    at.x >= box.left - pad && at.x <= box.right + pad && at.y >= box.top - pad && at.y <= box.bottom + pad
  const nearest = scene.lamps
    .map((lamp, index) => {
      const spot = lampPoint(stage, lampAt(stage, limits, lamp))
      return { index, spot, distance: Math.hypot(spot.x - at.x, spot.y - at.y) }
    })
    .sort((a, b) => a.distance - b.distance)[0]
  if (allowed.lamp && nearest !== undefined && nearest.distance <= rules.grabRadius) {
    return {
      grab: { _tag: "Lamp", index: nearest.index, dx: nearest.spot.x - at.x, dy: nearest.spot.y - at.y },
      jump: false
    }
  }
  if (allowed.puppet && onPuppet) {
    const feet = puppetPoint(stage, pose, { x: 0, y: 0 })
    return { grab: { _tag: "Puppet", dx: feet.x - at.x, dy: feet.y - at.y }, jump: false }
  }
  if (allowed.lamp && nearest !== undefined) {
    return { grab: { _tag: "Lamp", index: nearest.index, dx: 0, dy: 0 }, jump: true }
  }
  return null
}

export const dragScene = (arena: Arena, scene: Scene, grab: Grab, at: Point, lockHeight: boolean): Scene => {
  const { stage, limits } = arena
  const point = { x: at.x + grab.dx, y: at.y + grab.dy }
  if (grab._tag === "Puppet") {
    return { ...scene, pose: poseNorm(stage, limits, poseFrom(stage, point, limits)) }
  }
  return {
    ...scene,
    lamps: scene.lamps.map((lamp, index) => {
      if (index !== grab.index) {
        return lamp
      }
      const next = lampNorm(stage, limits, lampFrom(stage, point, limits))
      return { ...lamp, x: next.x, height: lockHeight ? lamp.height : next.height }
    })
  }
}

export interface MarkRules {
  readonly top: number
  readonly drop: number
}

export const blockedMark = (
  arena: Arena,
  lamp: Lamp,
  pose: Pose,
  outline: ReadonlyArray<Point>,
  rules: MarkRules
): Point => {
  const box = boxOf(shadowOf(arena, lamp, pose, outline))
  return { x: (box.left + box.right) / 2, y: Math.max(rules.top, box.top + (box.bottom - box.top) * rules.drop) }
}

export interface ShowRules {
  readonly spots: ReadonlyArray<ReadonlyArray<number>>
  readonly height: number
}

export const showLamps = (lights: ReadonlyArray<number>, rules: ShowRules): ReadonlyArray<ColorLamp> => {
  const spots = rules.spots[Math.min(lights.length, rules.spots.length) - 1] ?? []
  return lights.map((light, index) => ({ x: spots[index] ?? 0.5, height: rules.height, light }))
}

export const toggleLight = (
  lamps: ReadonlyArray<ColorLamp>,
  light: number,
  rules: ShowRules
): ReadonlyArray<ColorLamp> => {
  const on = lamps.some((lamp) => lamp.light === light)
  const colored = lamps.filter((lamp) => lamp.light !== White && lamp.light !== light)
  const lights =
    light === White
      ? [White]
      : on
        ? colored.length === 0
          ? [White]
          : colored.map((lamp) => lamp.light)
        : [...lamps.flatMap((lamp) => (lamp.light === White ? [] : [lamp.light])), light].sort((a, b) => a - b)
  return showLamps(lights, rules).map((fresh) => lamps.find((lamp) => lamp.light === fresh.light) ?? fresh)
}
