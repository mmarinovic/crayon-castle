import type { Html } from "@effect/ui/html"
import { animate } from "../../../components/game-kit/motion.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { JarDragIds, LightAndDarkMessage, RungDragIds } from "../light-and-dark-message.ts"
import type { LightAndDarkModel, ShadeLab } from "../light-and-dark-message.ts"
import { JarArt, Shelf } from "./jars.ts"

const JarTray = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, text: Text) =>
  h.div
    .key("tray")
    .class(
      "flex flex-wrap justify-center gap-[clamp(6px,1.6cqw,16px)] w-full max-w-[860px] min-h-[clamp(70px,16cqh,150px)] p-[clamp(8px,2cqmin,18px)] border-3 border-dashed border-ink/30 rounded-4xl bg-card/60"
    )
    .attrs({ role: "group", "aria-label": text.strings.games["light-and-dark"].tips.order })
    .children(
      lab.tray.map((jar) =>
        model.placed.includes(jar)
          ? h.span.key(`gap-${jar}`).class("w-[clamp(44px,11cqw,104px)]").attr("aria-hidden", "true")
          : h.button
              .key(`jar-${jar}`)
              .class(
                "w-[clamp(44px,11cqw,104px)] p-0 bg-transparent border-0 touch-none cursor-grab transition-transform duration-120 aria-pressed:-translate-y-2 aria-pressed:scale-110 motion-reduce:transition-none",
                lab.hintRung === jar && "motion-safe:animate-bounce"
              )
              .attrs({
                type: "button",
                "aria-label": `${text.strings.crayons[lab.orderHue]} ${jar + 1}`,
                "aria-pressed": String(model.selected === jar)
              })
              .attr("data-drag-id", JarDragIds.id(jar))
              .on("click", LightAndDarkMessage.PickedJar({ rung: jar }))
              .children(JarArt(h, lab.rungs[jar] ?? null))
      )
    )

export const OrderStage = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, text: Text) => {
  const s = text.strings.games["light-and-dark"]
  return [
    !lab.finished && JarTray(h, model, lab, text),
    Shelf(h, {
      label: s.shelf,
      light: s.light,
      dark: s.dark,
      children: lab.rungs.map((color, rung) => {
        const filled = model.placed.includes(rung)
        const base = h.button
          .key(`rung-${rung}-${filled ? "on" : "off"}-${model.wrong === rung ? model.wiggles : 0}`)
          .class(
            "relative flex-1 max-w-[130px] min-w-0 p-0.5 bg-transparent border-0 rounded-2xl transition-colors duration-150 data-drop-over:bg-sun/50",
            lab.hintRung === rung && "outline-4 outline-offset-2 outline-sun motion-safe:animate-pulse"
          )
          .attrs({ type: "button", "aria-label": fill(s.rung, { number: rung + 1 }) })
          .attr("data-drop-id", filled ? undefined : RungDragIds.id(rung))
          .on("click", LightAndDarkMessage.TappedRung({ rung }))
        const moving = filled
          ? base.onMount(animate("pop"))
          : model.wrong === rung
            ? base.onMount(animate("wobble"))
            : base
        return moving.children(JarArt(h, filled ? color : null))
      })
    })
  ]
}
