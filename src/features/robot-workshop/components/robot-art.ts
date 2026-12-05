import type { Html } from "@effect/ui/html"
import { KidShapeArt, kidShapePath } from "../../../components/game-kit/kid-shape.ts"
import { Ink } from "../../../constants/brand.ts"
import { BasicInks } from "../../../constants/basic-colors.ts"
import { RobotTrims } from "../../../constants/robot-workshop.ts"
import type { RobotSlot } from "../../../constants/robot-workshop.ts"
import type { RobotPart } from "../../../engine/robot-workshop.ts"
import type { HexColor } from "../../../domain/coloring.ts"

interface SlotBox {
  readonly x: number
  readonly y: number
  readonly size: number
}

const Boxes: Readonly<Record<RobotSlot, ReadonlyArray<SlotBox>>> = {
  topper: [{ x: 100, y: 24, size: 30 }],
  head: [{ x: 100, y: 78, size: 54 }],
  body: [{ x: 100, y: 152, size: 82 }],
  feet: [
    { x: 74, y: 216, size: 34 },
    { x: 126, y: 216, size: 34 }
  ]
}

const fillOf = (part: RobotPart): HexColor => BasicInks[part.color]

const DrawOrder: ReadonlyArray<RobotSlot> = ["feet", "body", "topper", "head"]

export interface RobotArtOptions {
  readonly parts: Readonly<Partial<Record<RobotSlot, RobotPart>>>
  readonly slots: ReadonlyArray<RobotSlot>
  readonly next: RobotSlot | null
  readonly mode: "build" | "plan" | "plainPlan"
  readonly happy: boolean
}

export const RobotArt = <M>(h: Html.H<M>, options: RobotArtOptions) => {
  const plain = options.mode === "plainPlan"
  const line = plain ? RobotTrims.planLine : Ink
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 200 240", "aria-hidden": "true" })
    .children(
      options.parts.body !== undefined &&
        h.path.key("arms").attrs({
          d: "M58 146c-16 0-22 10-26 24 M142 146c16 0 22 10 26 24",
          fill: "none",
          stroke: line,
          "stroke-width": "6",
          "stroke-linecap": "round"
        }),
      options.parts.body !== undefined &&
        !options.slots.includes("feet") &&
        h.g.key("wheels").children(
          h.path.attrs({ d: "M80 192v10 M120 192v10", stroke: line, "stroke-width": "6", "stroke-linecap": "round" }),
          h.circle.attrs({
            cx: "80",
            cy: "214",
            r: "14",
            fill: plain ? "none" : RobotTrims.metal,
            stroke: line,
            "stroke-width": "4"
          }),
          h.circle.attrs({
            cx: "120",
            cy: "214",
            r: "14",
            fill: plain ? "none" : RobotTrims.metal,
            stroke: line,
            "stroke-width": "4"
          })
        ),
      options.parts.topper !== undefined &&
        options.slots.includes("topper") &&
        h.path.key("stick").attrs({ d: "M100 38v14", stroke: line, "stroke-width": "5", "stroke-linecap": "round" }),
      options.parts.feet !== undefined &&
        options.slots.includes("feet") &&
        h.path
          .key("legs")
          .attrs({ d: "M80 192v8 M120 192v8", stroke: line, "stroke-width": "6", "stroke-linecap": "round" }),
      DrawOrder.flatMap((slot) => {
        if (!options.slots.includes(slot)) {
          return []
        }
        const part = options.parts[slot]
        const boxes = Boxes[slot]
        if (part === undefined) {
          return h.g.key(`empty-${slot}`).children(
            boxes.map((box, index) =>
              h.rect
                .key(String(index))
                .class(options.next === slot && "motion-safe:animate-pulse")
                .attrs({
                  x: String(box.x - box.size / 2),
                  y: String(box.y - box.size / 2),
                  width: String(box.size),
                  height: String(box.size),
                  rx: "10",
                  fill: "none",
                  stroke: Ink,
                  "stroke-width": options.next === slot ? "3.5" : "2.5",
                  "stroke-dasharray": "7 6",
                  opacity: options.next === slot ? "0.9" : "0.35"
                })
            )
          )
        }
        return h.g
          .key(`${slot}-${part.shape}-${part.color}`)
          .class(options.mode === "build" && "motion-safe:animate-swirl [transform-box:fill-box] origin-center")
          .children(
            boxes.map((box, index) =>
              plain
                ? h.path.key(String(index)).attrs({
                    d: kidShapePath(part.shape, box.x, box.y, box.size),
                    fill: "none",
                    stroke: RobotTrims.planLine,
                    "stroke-width": "3.5",
                    "stroke-linejoin": "round"
                  })
                : h.g
                    .key(String(index))
                    .children(
                      KidShapeArt(h, { shape: part.shape, fill: fillOf(part), x: box.x, y: box.y, size: box.size })
                    )
            )
          )
      }),
      options.parts.head !== undefined &&
        options.slots.includes("head") &&
        h.g.key("face").children(
          h.circle.attrs({
            cx: "89",
            cy: "78",
            r: "6",
            fill: options.happy ? RobotTrims.glow : RobotTrims.eye,
            stroke: Ink,
            "stroke-width": "2.5"
          }),
          h.circle.attrs({
            cx: "111",
            cy: "78",
            r: "6",
            fill: options.happy ? RobotTrims.glow : RobotTrims.eye,
            stroke: Ink,
            "stroke-width": "2.5"
          }),
          h.circle.attrs({ cx: "89", cy: "78", r: "2.5", fill: Ink }),
          h.circle.attrs({ cx: "111", cy: "78", r: "2.5", fill: Ink })
        ),
      options.parts.body !== undefined &&
        options.happy &&
        h.path.key("smile").attrs({
          d: "M88 150c6 8 18 8 24 0",
          fill: "none",
          stroke: Ink,
          "stroke-width": "4",
          "stroke-linecap": "round"
        })
    )
}
