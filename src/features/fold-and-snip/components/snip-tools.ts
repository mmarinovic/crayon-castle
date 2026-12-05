import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { punchCut } from "../../../engine/fold-and-snip.ts"
import type { PunchShape } from "../../../engine/fold-and-snip.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { FoldAndSnipMessage } from "../fold-and-snip-message.ts"
import type { FoldAndSnipModel } from "../fold-and-snip-message.ts"

export const sectionLabel = "text-muted font-display text-[0.78rem] tracking-[0.08em] uppercase"

const PunchIcon = (h: Html.H<FoldAndSnipMessage>, shape: PunchShape) => {
  const at = { x: 12, y: 12.5 }
  const cut = punchCut(shape, at, 17)
  const ring = cut.rings[0] ?? []
  return h.svg
    .class("size-8")
    .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
    .children(
      h.polygon.attrs({
        points: ring.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" "),
        fill: "currentColor"
      })
    )
}

const DollIcon = (h: Html.H<FoldAndSnipMessage>) =>
  h.svg
    .class("size-9")
    .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true", fill: "currentColor" })
    .children(
      h.circle.attrs({ cx: "12", cy: "5", r: "3" }),
      h.path.attrs({ d: "M1 9h22v2.4h-7l2.5 7.6h-3.6v4h-1.8v-4h-2.2v4H9.1v-4H5.5L8 11.4H1z" })
    )

const ToolTile = (
  h: Html.H<FoldAndSnipMessage>,
  options: { readonly pressed: boolean; readonly label: string; readonly message: FoldAndSnipMessage },
  icon: ReturnType<typeof PunchIcon>
) =>
  h.button
    .class(
      "flex-none grid place-items-center size-14 border-3 border-ink rounded-2xl shadow-hard-3 tall:size-12",
      ui.press,
      options.pressed ? "bg-sun" : "bg-card"
    )
    .attrs({
      type: "button",
      "aria-pressed": String(options.pressed),
      "aria-label": options.label,
      title: options.label
    })
    .on("click", options.message)
    .children(icon)

export const SnipTools = (h: Html.H<FoldAndSnipMessage>, model: FoldAndSnipModel, text: Text) => {
  const strings = text.strings.games["fold-and-snip"]
  return h.div.class("flex flex-col gap-2").children(
    h.span.class(sectionLabel, "tall:hidden").children(strings.tools),
    h.div
      .class(`flex flex-wrap gap-2.5 tall:flex-nowrap tall:justify-center tall:gap-2 ${ui.hideScrollbar}`)
      .attrs({ role: "group", "aria-label": strings.tools })
      .children(
        h.button
          .key("scissors")
          .class(
            "flex-none grid place-items-center size-14 border-3 border-ink rounded-2xl shadow-hard-3 tall:size-12",
            ui.press,
            model.tool === "scissors" ? "bg-sun" : "bg-card"
          )
          .attrs({
            type: "button",
            "aria-pressed": String(model.tool === "scissors"),
            "aria-label": strings.scissors,
            title: strings.scissors
          })
          .on("click", FoldAndSnipMessage.PickedTool({ tool: "scissors" }))
          .children(Icon(h, "scissors", "size-8")),
        (["circle", "heart", "star", "triangle"] as const).map((shape) =>
          ToolTile(
            h,
            {
              pressed: model.tool === shape,
              label: strings[shape],
              message: FoldAndSnipMessage.PickedTool({ tool: shape })
            },
            PunchIcon(h, shape)
          ).key(shape)
        ),
        model.fold === "accordion" &&
          h.button
            .key("doll")
            .class(
              "flex-none grid place-items-center size-14 border-3 border-ink rounded-2xl shadow-hard-3 bg-pink text-white tall:size-12",
              ui.press,
              model.cuts.length === 0 && "motion-safe:animate-bounce"
            )
            .attrs({ type: "button", "aria-label": strings.doll, title: strings.doll })
            .on("click", FoldAndSnipMessage.ClickedDoll())
            .children(DollIcon(h))
      )
  )
}
