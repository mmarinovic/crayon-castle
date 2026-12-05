import { AppConfig } from "../config.ts"
import { JigsawColors } from "../constants/puzzle-games.ts"
import {
  clampToTable,
  gridSide,
  homeOnTable,
  jigsawLayout,
  makeEdges,
  makePieces,
  scatterPieces,
  snapsHome
} from "../engine/jigsaw.ts"
import type { JigsawPoint } from "../engine/jigsaw.ts"
import { seededRandom } from "../engine/random.ts"
import { reducedMotion } from "../platform/motion.ts"
import { White } from "../constants/basic-colors.ts"

const SvgNs = "http://www.w3.org/2000/svg"

export interface JigsawTableOptions {
  readonly image: string
  readonly pieces: number
  readonly seed: number
  readonly label: string
  readonly onPlaced: (placed: number, total: number) => void
}

const svg = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Readonly<Record<string, string | number>>
): SVGElementTagNameMap[K] => {
  const element = document.createElementNS(SvgNs, tag)
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value))
  }
  return element
}

const pop = (element: SVGGElement) => {
  if (reducedMotion()) {
    return
  }
  element.animate([{ transform: "scale(1.12)" }, { transform: "scale(0.97)" }, { transform: "scale(1)" }], {
    duration: 320,
    easing: "ease-out"
  })
}
export const attachJigsawTable = (host: HTMLElement, options: JigsawTableOptions): (() => void) => {
  const config = AppConfig.jigsaw
  const random = seededRandom(options.seed)
  const side = gridSide(options.pieces)
  const aspect = host.clientWidth / Math.max(1, host.clientHeight)
  const layout = jigsawLayout(options.pieces, config.boardSize, aspect, config.trayShare, config.edgeShare)
  const { cell, board, boardSize } = layout
  const pieces = makePieces(makeEdges(side, side, random), cell, config.tabDepth)
  const start = scatterPieces(pieces, layout, random, cell * config.keepAway)
  const uid = `jigsaw-${options.seed.toString(36)}`

  const root = svg("svg", {
    viewBox: `0 0 ${layout.width} ${layout.height}`,
    preserveAspectRatio: "xMidYMid meet",
    role: "img",
    "aria-label": options.label,
    class: "block size-full touch-none select-none"
  })
  const defs = svg("defs", {})
  root.append(defs)

  root.append(
    svg("rect", {
      x: board.x - 6,
      y: board.y - 6,
      width: boardSize + 12,
      height: boardSize + 12,
      rx: 14,
      fill: JigsawColors.table,
      stroke: JigsawColors.ghostFrame,
      "stroke-width": 4,
      "stroke-dasharray": "14 10"
    })
  )
  const ghost = svg("image", {
    href: options.image,
    x: board.x,
    y: board.y,
    width: boardSize,
    height: boardSize,
    opacity: 0.22,
    preserveAspectRatio: "none"
  })
  root.append(ghost)
  const placedLayer = svg("g", {})
  const looseLayer = svg("g", {})
  root.append(placedLayer, looseLayer)

  const positions: Array<JigsawPoint> = [...start]
  const placed = new Set<number>()
  const groups = pieces.map((piece) => {
    const clipId = `${uid}-${piece.index}`
    const clip = svg("clipPath", { id: clipId })
    clip.append(svg("path", { d: piece.path }))
    defs.append(clip)
    const group = svg("g", { class: "cursor-grab", "data-piece": piece.index })
    const inner = svg("g", {})
    inner.style.transformBox = "fill-box"
    inner.style.transformOrigin = "center"
    const shifted = svg("g", { transform: `translate(${board.x} ${board.y})` })
    shifted.append(
      svg("path", {
        d: piece.path,
        fill: White,
        style: `filter: drop-shadow(3px 4px 0 ${JigsawColors.shadow})`
      }),
      svg("image", {
        href: options.image,
        x: 0,
        y: 0,
        width: boardSize,
        height: boardSize,
        "clip-path": `url(#${clipId})`,
        preserveAspectRatio: "none"
      }),
      svg("path", {
        d: piece.path,
        fill: "none",
        stroke: JigsawColors.outline,
        "stroke-width": 2.5,
        "stroke-linejoin": "round"
      })
    )
    inner.append(shifted)
    group.append(inner)
    looseLayer.append(group)
    return { group, inner, shifted }
  })

  const place = (index: number) => {
    const piece = pieces[index]
    const position = positions[index]
    const parts = groups[index]
    if (!piece || !position || !parts) {
      return
    }
    const home = homeOnTable(piece, layout)
    parts.group.setAttribute("transform", `translate(${position.x - home.x} ${position.y - home.y})`)
  }
  pieces.forEach((_, index) => place(index))

  const toTable = (event: PointerEvent): JigsawPoint => {
    const matrix = root.getScreenCTM()
    if (!matrix) {
      return { x: 0, y: 0 }
    }
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    return { x: point.x, y: point.y }
  }

  let drag: { readonly index: number; readonly pointer: number; readonly offset: JigsawPoint } | null = null

  const down = (event: PointerEvent, index: number) => {
    if (drag !== null) {
      return
    }
    const position = positions[index]
    const parts = groups[index]
    if (!position || !parts || placed.has(index)) {
      return
    }
    event.preventDefault()
    root.setPointerCapture(event.pointerId)
    const at = toTable(event)
    drag = { index, pointer: event.pointerId, offset: { x: at.x - position.x, y: at.y - position.y } }
    looseLayer.append(parts.group)
    parts.group.setAttribute("class", "cursor-grabbing")
    parts.inner.style.transform = "scale(1.06)"
  }

  const move = (event: PointerEvent) => {
    if (drag === null || event.pointerId !== drag.pointer) {
      return
    }
    const at = toTable(event)
    positions[drag.index] = clampToTable({ x: at.x - drag.offset.x, y: at.y - drag.offset.y }, layout)
    place(drag.index)
  }

  const up = (event: PointerEvent) => {
    if (drag === null || event.pointerId !== drag.pointer) {
      return
    }
    const index = drag.index
    drag = null
    const piece = pieces[index]
    const parts = groups[index]
    const position = positions[index]
    if (!piece || !parts || !position) {
      return
    }
    parts.inner.style.transform = ""
    parts.group.setAttribute("class", "cursor-grab")
    const home = homeOnTable(piece, layout)
    if (!snapsHome(position, home, cell * config.snapTolerance)) {
      return
    }
    positions[index] = home
    place(index)
    placed.add(index)
    parts.group.setAttribute("class", "pointer-events-none")
    parts.shifted.lastElementChild?.setAttribute("stroke", JigsawColors.placedOutline)
    parts.shifted.firstElementChild?.removeAttribute("style")
    placedLayer.append(parts.group)
    pop(parts.inner)
    if (placed.size === pieces.length) {
      groups.forEach((other) => other.shifted.lastElementChild?.setAttribute("stroke", "none"))
      ghost.setAttribute("opacity", "0")
    }
    options.onPlaced(placed.size, pieces.length)
  }

  const cancel = (event: PointerEvent) => {
    if (drag !== null && event.pointerId === drag.pointer) {
      const parts = groups[drag.index]
      if (parts) {
        parts.inner.style.transform = ""
      }
      drag = null
    }
  }

  const listeners = new AbortController()
  const signal = listeners.signal
  groups.forEach((parts, index) =>
    parts.group.addEventListener("pointerdown", (event) => down(event, index), { signal })
  )
  root.addEventListener("pointermove", move, { signal })
  root.addEventListener("pointerup", up, { signal })
  root.addEventListener("pointercancel", cancel, { signal })
  host.replaceChildren(root)

  return () => {
    listeners.abort()
    root.remove()
  }
}
