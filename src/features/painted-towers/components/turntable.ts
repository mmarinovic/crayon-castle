import { Component, Mount } from "@effect/ui"
import { Effect } from "effect"
import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { BlockColors, TableColors } from "../../../constants/painted-towers.ts"
import type { Block, Structure } from "../../../engine/painted-towers.ts"
import { SpinTable } from "./spin-table.ts"
import { reducedMotion } from "../../../platform/motion.ts"

const config = AppConfig.paintedTowers

interface Placed {
  readonly x: number
  readonly z: number
  readonly y: number
}

export interface TurntableOptions<M> {
  readonly structure: Structure
  readonly turns: number
  readonly maxHeight: number
  readonly build: boolean
  readonly camera: boolean
  readonly fresh: Placed | null
  readonly label: string
  readonly floorLabel: (index: number) => string
  readonly blockLabel: (block: Block) => string
  readonly cameraLabel: string
  readonly frontLabel: string
  readonly sideLabel: string
  readonly onColumn: (x: number, z: number) => M
  readonly onSpin: (turns: number) => M
}

type FaceName = "front" | "back" | "left" | "right" | "top" | "bottom"

const FaceTransforms: Readonly<Record<FaceName, string>> = {
  front: "translateZ(calc(var(--cube) / 2))",
  back: "rotateY(180deg) translateZ(calc(var(--cube) / 2))",
  right: "rotateY(90deg) translateZ(calc(var(--cube) / 2))",
  left: "rotateY(-90deg) translateZ(calc(var(--cube) / 2))",
  top: "rotateX(90deg) translateZ(calc(var(--cube) / 2))",
  bottom: "rotateX(-90deg) translateZ(calc(var(--cube) / 2))"
}

const FaceShade: Readonly<Record<FaceName, string>> = {
  front: "transparent",
  back: TableColors.sideShade,
  right: TableColors.sideShade,
  left: TableColors.sideShade,
  top: TableColors.shine,
  bottom: TableColors.shade
}

const Faces: ReadonlyArray<FaceName> = ["front", "back", "right", "left", "top", "bottom"]

const at = (x: number, y: number, z: number): string =>
  `translate3d(calc(var(--cube) * ${x}), calc(var(--cube) * ${y}), calc(var(--cube) * ${z}))`

const DropBlock = Mount.make("DropBlock", {}, (node: HTMLElement) =>
  Effect.sync(() => {
    if (!reducedMotion()) {
      node.animate(
        [
          { transform: "translateY(calc(var(--cube) * -1.6))" },
          { transform: "translateY(0)", offset: 0.6 },
          { transform: "translateY(calc(var(--cube) * -0.18))", offset: 0.8 },
          { transform: "translateY(0)" }
        ],
        { duration: 460, easing: "ease-in" }
      )
    }
  }).pipe(Effect.as(Component.noop))
)

const piece = "absolute left-0 top-0 [transform-style:preserve-3d]"

const CubeFaces = <M>(h: Html.H<M>, block: Block, label: string, onTap: M | null) =>
  Faces.map((face) => {
    const node = h.div
      .key(face)
      .class(
        "absolute inset-0 border-[3px] border-ink rounded-[5px] [backface-visibility:hidden] shadow-[inset_0_0_0_3px_rgba(255,255,255,0.22)]",
        onTap !== null && "cursor-pointer"
      )
      .style({
        transform: FaceTransforms[face],
        background: `linear-gradient(${FaceShade[face]}, ${FaceShade[face]}), ${BlockColors[block]}`
      })
    return onTap === null || face === "bottom"
      ? node.attr("aria-hidden", "true")
      : face === "front"
        ? node.attrs({ role: "button", "aria-label": label }).on("click", onTap)
        : node.attr("aria-hidden", "true").on("click", onTap)
  })

const Cube = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly block: Block
    readonly position: string
    readonly fresh: boolean
    readonly label: string
    readonly onTap: M | null
  }
) => {
  const inner = h.div
    .class("absolute inset-0 [transform-style:preserve-3d]")
    .children(CubeFaces(h, options.block, options.label, options.onTap))
  return h.div
    .key(options.key)
    .class(piece, "size-(--cube) -ml-[calc(var(--cube)/2)] -mt-[calc(var(--cube)/2)]")
    .style({ transform: options.position })
    .children(options.fresh ? inner.onMount(DropBlock({})) : inner)
}

const Marker = <M>(
  h: Html.H<M>,
  options: { readonly key: string; readonly position: string; readonly tone: string; readonly label: string }
) =>
  h.div
    .key(options.key)
    .class(piece, "size-[calc(var(--cube)*0.62)] -ml-[calc(var(--cube)*0.31)] -mt-[calc(var(--cube)*0.62)]")
    .style({ transform: options.position })
    .children(
      h.span
        .class(
          "absolute inset-0 grid place-items-center border-3 border-ink rounded-full shadow-hard-2 [backface-visibility:hidden]",
          options.tone
        )
        .attrs({ role: "img", "aria-label": options.label })
        .children(Icon(h, "eye", "size-[60%]"))
    )

export const Turntable = <M>(h: Html.H<M>, options: TurntableOptions<M>) => {
  const n = options.structure.size
  const half = (n - 1) / 2
  const disk = n * 1.42 + 0.5
  const cube = `min(${(100 / (n + 2.6)).toFixed(2)}cqw, ${(100 / (n * 0.7 + options.maxHeight * 0.8 + 1.7)).toFixed(2)}cqh, 150px)`
  const yaw = config.yaw + options.turns * -90
  const columns = Array.from({ length: n * n }, (_, index) => ({ x: index % n, z: Math.floor(index / n) }))
  return h.div
    .key("turntable")
    .class("group absolute inset-0 touch-none cursor-grab [perspective:1500px] data-dragging:cursor-grabbing")
    .style({ "--cube": cube })
    .attrs({ role: "group", "aria-label": options.label })
    .onMount(SpinTable({ slop: config.dragSlop, degrees: config.dragDegreesPerPixel }).pipe(Mount.map(options.onSpin)))
    .children(
      h.div
        .class(
          "absolute left-1/2 top-[54%] [transform-style:preserve-3d] transition-transform duration-700 ease-[cubic-bezier(0.2,0.9,0.25,1.15)] group-data-dragging:transition-none motion-reduce:transition-none"
        )
        .style({
          transform: `translateY(calc(var(--cube) * ${(options.maxHeight / 2 - 0.4).toFixed(2)})) rotateX(${config.pitch}deg) rotateY(calc(${yaw}deg + var(--spin, 0deg)))`
        })
        .children(
          h.div
            .key("rim")
            .class(piece, "rounded-full border-4 border-ink")
            .style({
              width: `calc(var(--cube) * ${disk})`,
              height: `calc(var(--cube) * ${disk})`,
              marginLeft: `calc(var(--cube) * ${-disk / 2})`,
              marginTop: `calc(var(--cube) * ${-disk / 2})`,
              background: TableColors.rim,
              transform: "translateY(calc(var(--cube) * 0.2)) rotateX(90deg)"
            }),
          h.div
            .key("disk")
            .class(piece, "rounded-full border-4 border-ink")
            .style({
              width: `calc(var(--cube) * ${disk})`,
              height: `calc(var(--cube) * ${disk})`,
              marginLeft: `calc(var(--cube) * ${-disk / 2})`,
              marginTop: `calc(var(--cube) * ${-disk / 2})`,
              background: `radial-gradient(circle at 40% 35%, ${TableColors.tile}, ${TableColors.top} 70%)`,
              transform: "rotateX(90deg)"
            }),
          h.div
            .key("tiles")
            .class(piece)
            .children(
              columns.map(({ x, z }) =>
                h.div
                  .key(`tile-${x}-${z}`)
                  .class(
                    piece,
                    "size-(--cube) -ml-[calc(var(--cube)/2)] -mt-[calc(var(--cube)/2)] border-2 border-dashed border-ink/40 rounded-md",
                    options.build && "cursor-pointer hover:bg-sun/50"
                  )
                  .style({ transform: `${at(x - half, -0.01, half - z)} rotateX(90deg)` })
                  .attrs(
                    options.build
                      ? { role: "button", "aria-label": options.floorLabel(z * n + x + 1) }
                      : { "aria-hidden": "true" }
                  )
                  .on("click", options.onColumn(x, z))
              )
            ),
          h.div
            .key("cubes")
            .class(piece)
            .children(
              columns.flatMap(({ x, z }) =>
                (options.structure.columns[z * n + x] ?? []).map((block, y) =>
                  Cube(h, {
                    key: `cube-${x}-${z}-${y}-${block}`,
                    block,
                    position: at(x - half, -(y + 0.5), half - z),
                    fresh:
                      options.fresh !== null && options.fresh.x === x && options.fresh.z === z && options.fresh.y === y,
                    label: options.blockLabel(block),
                    onTap: options.build ? options.onColumn(x, z) : null
                  })
                )
              )
            ),
          options.build
            ? h.div
                .key("markers")
                .class(piece)
                .children(
                  Marker(h, {
                    key: "front",
                    position: at(0, -0.05, n / 2 + 0.72),
                    tone: "bg-sun",
                    label: options.frontLabel
                  }),
                  Marker(h, {
                    key: "side",
                    position: `${at(n / 2 + 0.72, -0.05, 0)} rotateY(90deg)`,
                    tone: "bg-pink",
                    label: options.sideLabel
                  })
                )
            : null
        ),
      options.camera
        ? h.div
            .key("camera")
            .class("absolute bottom-1 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 pointer-events-none")
            .attrs({ role: "img", "aria-label": options.cameraLabel })
            .children(
              h.span.class("block w-0 h-0 border-x-[10px] border-x-transparent border-b-[14px] border-b-ink"),
              h.span
                .class(
                  "grid place-items-center size-14 border-3 border-ink rounded-2xl bg-sun shadow-hard-3 tall:size-12"
                )
                .children(Icon(h, "camera", "size-8 tall:size-7"))
            )
        : null
    )
}
