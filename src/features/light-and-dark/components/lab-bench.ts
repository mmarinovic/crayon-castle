import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import { AppConfig } from "../../../config.ts"
import { ShadePaintColors } from "../../../constants/light-and-dark.ts"
import { dropCount } from "../../../engine/light-and-dark.ts"
import type { ShadeDrops } from "../../../engine/light-and-dark.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { LightAndDarkMessage } from "../light-and-dark-message.ts"
import type { LightAndDarkModel, ShadeLab } from "../light-and-dark-message.ts"
import { BottleArt, JarArt, Shelf } from "./jars.ts"

const config = AppConfig.lightAndDark

const strings = (text: Text) => text.strings.games["light-and-dark"]

const Bottle = (
  h: Html.H<LightAndDarkMessage>,
  paint: "white" | "black",
  text: Text,
  glow: boolean,
  disabled: boolean
) =>
  h.button
    .class(
      "group flex flex-col items-center gap-1 w-[clamp(64px,min(24cqw,19cqh),136px)] p-1 bg-transparent border-0 disabled:opacity-40",
      glow && "motion-safe:animate-bounce"
    )
    .attrs({
      type: "button",
      "aria-label": paint === "white" ? strings(text).addWhite : strings(text).addBlack,
      title: paint === "white" ? strings(text).white : strings(text).black
    })
    .disabled(disabled)
    .on("click", LightAndDarkMessage.AddedDrop({ paint }))
    .children(
      h.span
        .class(
          "block w-full transition-transform duration-120 group-hover:-rotate-6 group-active:scale-90 group-active:rotate-[-18deg] motion-reduce:transition-none",
          glow && "drop-shadow-[0_0_10px_var(--color-sun)]"
        )
        .children(BottleArt(h, paint)),
      h.span
        .class(
          "px-2.5 py-0.5 border-2 border-ink rounded-full font-display text-[0.95rem] leading-tight",
          paint === "white" ? "bg-card" : "bg-ink text-white"
        )
        .children(paint === "white" ? strings(text).white : strings(text).black)
    )

const DropDots = (h: Html.H<LightAndDarkMessage>, drops: ShadeDrops) =>
  h.div
    .class("flex flex-wrap justify-center gap-1 min-h-4 max-w-[160px]")
    .attr("aria-hidden", "true")
    .children(
      [
        ...Array.from({ length: drops.white }, (_, index) => ({ key: `w${index}`, color: ShadePaintColors.white })),
        ...Array.from({ length: drops.black }, (_, index) => ({ key: `b${index}`, color: ShadePaintColors.black }))
      ].map((dot) =>
        h.span
          .key(dot.key)
          .class("size-4 border-2 border-ink rounded-full motion-safe:animate-swirl")
          .style({ background: dot.color })
      )
    )

const BigJar = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, label: string) =>
  h.div
    .key(`jar-${model.dropKey}`)
    .class("w-[clamp(110px,min(46cqw,34cqh),270px)]")
    .attrs({ role: "img", "aria-label": label })
    .onMount(animate(model.lastDrop === null ? "pour" : "glow"))
    .children(JarArt(h, lab.jar))

export const LabStage = <C extends View.Children<LightAndDarkMessage>>(h: Html.H<LightAndDarkMessage>, children: C) =>
  h.div.class("flex flex-col items-center justify-center gap-[clamp(10px,3cqh,28px)] size-full").children(children)

export const MakeStage = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, text: Text) => {
  const s = strings(text)
  const full = dropCount(model.drops) >= config.maxDrops
  const slots = Array.from({ length: config.ladderGoal }, (_, index) => model.shelf[index] ?? null)
  return [
    h.div
      .key("bench")
      .class("flex items-end justify-center gap-[clamp(8px,4cqw,40px)]")
      .children(
        Bottle(h, "white", text, false, full),
        h.div
          .class("flex flex-col items-center gap-2")
          .children(BigJar(h, model, lab, fill(s.jar, model.drops)), DropDots(h, model.drops)),
        Bottle(h, "black", text, false, full)
      ),
    Shelf(h, {
      label: s.shelf,
      light: s.light,
      dark: s.dark,
      children: slots.map((color, index) =>
        h.div
          .key(color ?? `empty-${index}`)
          .class("flex-1 max-w-[88px] min-w-0")
          .onMount(animate(color !== null && color === model.poured ? "land" : "pop"))
          .children(JarArt(h, color))
      )
    })
  ]
}

export const MatchStage = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, lab: ShadeLab, text: Text) => {
  const s = strings(text)
  const feeling = lab.feeling
  const done = feeling === "solved"
  const count = dropCount(model.drops)
  const glow = (paint: "white" | "black") => model.step === paint
  return [
    h.div
      .key("match")
      .class("flex items-center justify-center gap-[clamp(10px,4cqw,44px)]")
      .children(
        h.figure
          .class("m-0 flex flex-col items-center gap-2")
          .children(
            h.div
              .key(`target-${model.round}`)
              .class("w-[clamp(90px,min(32cqw,26cqh),210px)] -rotate-3")
              .attrs({ role: "img", "aria-label": s.target })
              .onMount(animate("pour"))
              .children(JarArt(h, lab.target)),
            h.figcaption.class("font-display text-[1.05rem] text-muted").children(s.target)
          ),
        h.span
          .key(`feeling-${feeling}`)
          .class(
            "grid place-items-center flex-none size-14 border-3 border-ink rounded-full font-display text-[1.6rem] motion-safe:animate-swirl narrow:size-11",
            feeling === "solved" ? "bg-mint" : feeling === "close" ? "bg-sun" : "bg-card"
          )
          .attr("aria-hidden", "true")
          .children(feeling === "solved" ? Icon(h, "check", "size-8") : feeling === "close" ? "≈" : "?"),
        h.figure
          .class("m-0 flex flex-col items-center gap-2")
          .children(
            BigJar(h, model, lab, fill(s.jar, model.drops)),
            h.figcaption.class("font-display text-[1.05rem] text-muted").children(s.yours)
          )
      ),
    h.div
      .key("bottles")
      .class("flex items-end justify-center gap-6")
      .children(
        Bottle(h, "white", text, glow("white"), done || count >= config.maxDrops),
        DropDots(h, model.drops),
        Bottle(h, "black", text, glow("black"), done || count >= config.maxDrops)
      )
  ]
}
