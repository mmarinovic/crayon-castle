import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { ShadeColors } from "../../../constants/sneaky-shades.ts"
import {
  bestFrameFor,
  CoolLamp,
  illusionStrength,
  isVanished,
  underLight,
  vanishColor,
  vanishEnd,
  WarmLamp
} from "../../../engine/sneaky-shades.ts"
import type {
  CraftRound,
  Direction,
  LampRound,
  SpotRound,
  TwinsRound,
  VanishRound
} from "../../../engine/sneaky-shades.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import { SneakyShadesMessage, TwinDragIds } from "../sneaky-shades-message.ts"
import type { SneakyShadesModel } from "../sneaky-shades-message.ts"
import { DemoHand } from "./demo-hand.ts"

type H = Html.H<SneakyShadesMessage>

const config = AppConfig.sneakyShades

const strings = (text: Text) => text.strings.games["sneaky-shades"]

const columnsFor = (tiles: number): number => (tiles <= 4 ? 2 : tiles <= 9 ? 3 : 4)

const Sparkle = (h: H, place: string) =>
  h.span
    .class("absolute grid place-items-center size-12 rounded-full bg-sun border-3 border-ink shadow-hard-3", place)
    .attr("aria-hidden", "true")
    .onMount(animate("pop"))
    .children(Icon(h, "sparkle", "size-7"))

export const SpotStage = (h: H, model: SneakyShadesModel, round: SpotRound, text: Text) => {
  const columns = columnsFor(round.tiles)
  const rows = Math.ceil(round.tiles / columns)
  const demo = !model.touched && !model.seen.includes("spot")
  return h.div
    .key(`spot-${model.round}`)
    .class(`relative grid gap-[clamp(8px,2.4cqmin,18px)] p-[clamp(10px,3cqmin,24px)] ${ui.popup}`)
    .style({
      width: `min(94cqw, ${(94 * columns) / rows}cqh)`,
      gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`
    })
    .onMount(animate("land"))
    .children(
      Array.from({ length: round.tiles }, (_, index) => {
        const odd = index === round.oddIndex
        const missed = model.misses.includes(index)
        const found = model.solved && odd
        return h.button
          .key(`tile-${index}-${missed ? "x" : "o"}`)
          .class(
            "relative aspect-square rounded-[24%] border-3 border-ink shadow-hard-3 transition-[transform,opacity] duration-300 active:scale-90 motion-reduce:transition-none",
            missed && "opacity-30 scale-90",
            model.solved && !odd && "opacity-40 scale-90",
            found && "z-10 scale-110 outline-4 outline-offset-4 outline-sun",
            model.hint && odd && !model.solved && "motion-safe:animate-pulse outline-4 outline-offset-2 outline-sun"
          )
          .style({ background: odd ? round.odd : round.base })
          .attrs({ type: "button", "aria-label": fill(strings(text).tile, { number: index + 1 }) })
          .disabled(model.solved || missed)
          .on("click", SneakyShadesMessage.TappedTile({ index }))
          .onMount(animate(missed ? "wobble" : found ? "pop" : "land"))
          .children(found && Sparkle(h, "-top-4 -right-4"))
      }),
      demo && DemoHand(h, "tap", "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2")
    )
}

const ShapePaths: Readonly<Record<VanishRound["shape"], string>> = {
  star: "M50 6 L62 36 L94 38 L69 58 L78 90 L50 72 L22 90 L31 58 L6 38 L38 36Z",
  heart:
    "M50 88 C20 66 6 50 6 32 C6 18 18 8 31 8 C40 8 46 13 50 20 C54 13 60 8 69 8 C82 8 94 18 94 32 C94 50 80 66 50 88Z",
  circle: "M50 8 A42 42 0 1 1 49.9 8Z",
  drop: "M50 6 C64 30 84 46 84 64 A34 34 0 0 1 16 64 C16 46 36 30 50 6Z"
}

const DialIcons: Readonly<Record<Direction, readonly [IconName, IconName]>> = {
  light: ["moonlit", "sunny"],
  chroma: ["contrast", "drop"],
  hue: ["palette", "palette"]
}

const backdropStyle = (round: VanishRound): Readonly<Record<string, string>> =>
  round.pattern === "stripes"
    ? {
        background: `repeating-linear-gradient(135deg, ${round.backdrop} 0 22px, ${round.patternColor} 22px 30px)`
      }
    : round.pattern === "dots"
      ? {
          backgroundColor: round.backdrop,
          backgroundImage: `radial-gradient(${round.patternColor} 22%, transparent 24%), repeating-linear-gradient(45deg, ${round.backdrop} 0 18px, ${round.patternColor} 18px 22px)`,
          backgroundSize: "34px 34px, auto"
        }
      : { background: round.backdrop }

export const VanishStage = (h: H, model: SneakyShadesModel, round: VanishRound, text: Text) => {
  const s = strings(text)
  const melted = model.solved || isVanished(round, model.dial)
  const color = model.solved ? round.backdrop : vanishColor(round, model.dial)
  const [low, high] = DialIcons[round.direction]
  const demo = !model.touched && !model.seen.includes("vanish")
  const toward = model.dial < round.target ? "right" : "left"
  const labels: Readonly<Record<Direction, readonly [string, string]>> = {
    light: [s.darker, s.lighter],
    chroma: [s.duller, s.brighter],
    hue: [s.otherWay, s.otherWay]
  }
  return h.div
    .key(`vanish-${model.round}`)
    .class("flex flex-col items-center gap-[clamp(10px,3cqh,26px)] w-full")
    .onMount(animate("land"))
    .children(
      h.div
        .class(
          "relative grid place-items-center aspect-[4/3] border-3 border-ink rounded-5xl overflow-hidden shadow-hard-6"
        )
        .style({ width: "min(94cqw, 92cqh)", ...backdropStyle(round) })
        .attrs({ role: "img", "aria-label": s.shape })
        .children(
          h.svg
            .key(model.solved ? "melted" : "shape")
            .class(
              "w-[46%] transition-transform duration-500 motion-reduce:transition-none",
              model.solved && "scale-110"
            )
            .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
            .onMount(animate(model.solved ? "glow" : "pop"))
            .children(
              h.path.attrs({ d: ShapePaths[round.shape], fill: color }),
              model.solved &&
                h.path.attrs({
                  d: ShapePaths[round.shape],
                  fill: "none",
                  stroke: ShadeColors.hand,
                  "stroke-width": "2.5",
                  "stroke-dasharray": "5 6",
                  "stroke-linecap": "round"
                })
            ),
          model.solved && Sparkle(h, "top-4 right-4")
        ),
      h.div
        .class(
          "relative flex items-center gap-2 p-2 border-3 border-ink rounded-full bg-card shadow-hard-3",
          melted && !model.solved && "outline-4 outline-sun"
        )
        .style({ width: "min(94cqw, 92cqh)" })
        .children(
          h.span
            .class(
              "grid place-items-center flex-none size-12 rounded-full border-3 border-ink",
              model.hint && toward === "left" && "bg-sun motion-safe:animate-bounce"
            )
            .style(model.hint && toward === "left" ? {} : { background: vanishEnd(round, 0) })
            .attrs({ role: "img", "aria-label": labels[round.direction][0] })
            .children(Icon(h, low, "size-6")),
          h.div.class("relative flex-1 min-w-0").children(
            h.input
              .class(
                "block w-full h-14 m-0 appearance-none bg-transparent cursor-pointer rounded-full border-2 border-ink [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-13 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-sun [&::-webkit-slider-thumb]:shadow-hard-2 [&::-moz-range-thumb]:size-12 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4 [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-sun disabled:cursor-default"
              )
              .style({ background: `linear-gradient(90deg, ${vanishEnd(round, 0)}, ${vanishEnd(round, 1)})` })
              .attrs({ type: "range", min: "0", max: "1000", step: "1", "aria-label": s.tips.vanish })
              .value(String(Math.round(model.dial * 1000)))
              .disabled(model.solved)
              .on("input", ({ value }) => SneakyShadesMessage.MovedDial({ value: Number(value) / 1000 }))
              .on("change", ({ value }) => SneakyShadesMessage.ReleasedDial({ value: Number(value) / 1000 })),
            demo && DemoHand(h, "slide", "left-1/2 top-1/2 -ml-8 -mt-6")
          ),
          h.span
            .class(
              "grid place-items-center flex-none size-12 rounded-full border-3 border-ink",
              model.hint && toward === "right" && "bg-sun motion-safe:animate-bounce"
            )
            .style(model.hint && toward === "right" ? {} : { background: vanishEnd(round, 1) })
            .attrs({ role: "img", "aria-label": labels[round.direction][1] })
            .children(Icon(h, high, "size-6"))
        )
    )
}

const Frame = (
  h: H,
  options: {
    readonly key: string
    readonly frame: string
    readonly center: string
    readonly draggable: boolean
    readonly selected?: boolean
    readonly onTap?: SneakyShadesMessage
    readonly label: string
  }
) => {
  const center = h.span
    .class("block w-[36%] aspect-square rounded-[14%] touch-none", options.draggable && "cursor-grab")
    .style({ background: options.center })
    .attrs(options.draggable ? { "data-drag-id": options.key, "data-drop-id": options.key } : {})
  const frameClass = [
    "relative grid place-items-center aspect-square rounded-5xl border-3 border-ink shadow-hard-5 transition-[background-color,transform] duration-500 motion-reduce:transition-none",
    options.selected === true && "outline-5 outline-offset-4 outline-sun scale-[1.03]"
  ]
  return options.onTap === undefined
    ? h.div
        .key(options.key)
        .class(...frameClass)
        .style({ background: options.frame, width: "min(44cqw, 66cqh)" })
        .attrs({ role: "img", "aria-label": options.label })
        .children(center)
    : h.button
        .key(options.key)
        .class(...frameClass, ui.press)
        .style({ background: options.frame, width: "min(44cqw, 66cqh)" })
        .attrs({ type: "button", "aria-label": options.label, "aria-pressed": String(options.selected === true) })
        .on("click", options.onTap)
        .children(center)
}

const Joined = (h: H, colors: readonly [string, string], key: string) =>
  h.div
    .key(key)
    .class("relative grid place-items-center border-3 border-ink rounded-5xl shadow-hard-5 bg-card aspect-[2/1]")
    .style({ width: "min(90cqw, 130cqh)", background: ShadeColors.reveal })
    .onMount(animate("pop"))
    .children(
      h.div
        .class("flex w-[64%] h-[46%]")
        .children(
          h.span.class("flex-1 rounded-l-3xl").style({ background: colors[0] }),
          h.span.class("flex-1 rounded-r-3xl").style({ background: colors[1] })
        ),
      Sparkle(h, "-top-5 -right-3")
    )

const SameIcon = (h: H, same: boolean) =>
  h.svg
    .class("size-10 flex-none")
    .attrs({ viewBox: "0 0 40 40", "aria-hidden": "true" })
    .children(
      h.circle.attrs({ cx: "12", cy: "20", r: "9", fill: "currentColor" }),
      h.circle.attrs({
        cx: "28",
        cy: "20",
        r: same ? "9" : "6",
        fill: same ? "currentColor" : "none",
        stroke: "currentColor",
        "stroke-width": "3"
      })
    )

export const TwinsStage = (h: H, model: SneakyShadesModel, round: TwinsRound, text: Text) => {
  const s = strings(text)
  if (model.joined) {
    return h.div
      .key(`twins-joined-${model.round}`)
      .class("grid place-items-center size-full")
      .children(Joined(h, round.centers, "bar"))
  }
  return h.div
    .key(`twins-${model.round}`)
    .class("flex flex-col items-center gap-[clamp(12px,4cqh,32px)] w-full")
    .onMount(animate("land"))
    .children(
      h.div.class("relative flex justify-center gap-[4cqw]").children(
        Frame(h, {
          key: TwinDragIds.id(0),
          frame: round.frames[0],
          center: round.centers[0],
          draggable: model.guess !== null,
          label: s.tips.twins
        }),
        Frame(h, {
          key: TwinDragIds.id(1),
          frame: round.frames[1],
          center: round.centers[1],
          draggable: model.guess !== null,
          label: s.tips.twins
        }),
        model.guess !== null && DemoHand(h, "drag", "top-1/2 left-1/4")
      ),
      model.guess === null &&
        h.div.class("flex gap-3").children(
          (["same", "different"] as const).map((guess) =>
            h.button
              .key(guess)
              .class(
                "inline-flex items-center gap-2 min-h-16 px-5 border-3 border-ink rounded-3xl font-display text-[1.25rem] shadow-hard",
                ui.press,
                guess === "same" ? "bg-mint" : "bg-blush"
              )
              .attrs({ type: "button", "aria-label": guess === "same" ? s.same : s.different })
              .on("click", SneakyShadesMessage.PickedGuess({ guess }))
              .children(SameIcon(h, guess === "same"), guess === "same" ? s.same : s.different)
          )
        )
    )
}

const LampGlow = (h: H, light: string, lit: boolean) =>
  h.span
    .class(
      "absolute inset-0 pointer-events-none transition-opacity duration-1000 motion-reduce:transition-none",
      lit ? "opacity-0" : "opacity-100"
    )
    .style({ background: `radial-gradient(circle at 50% -10%, ${light} 0%, transparent 70%)` })

const LampBulb = (h: H, icon: IconName, color: string, label: string, lit: boolean) =>
  h.span
    .class(
      "absolute top-2 left-1/2 -translate-x-1/2 grid place-items-center size-12 rounded-full border-3 border-ink shadow-hard-2 transition-colors duration-1000"
    )
    .style({ background: lit ? ShadeColors.hand : color })
    .attrs({ role: "img", "aria-label": label })
    .children(Icon(h, icon, "size-6"))

export const LampStage = (h: H, model: SneakyShadesModel, round: LampRound, text: Text) => {
  const s = strings(text)
  const revealed = model.lampPick !== null
  const warmTray = underLight(ShadeColors.tray, WarmLamp)
  const coolTray = underLight(ShadeColors.tray, CoolLamp)
  const tile =
    "aspect-square rounded-[22%] border-3 border-ink shadow-hard-3 transition-colors duration-1000 motion-reduce:transition-none"
  return h.div
    .key(`lamp-${model.round}`)
    .class("grid grid-cols-2 border-3 border-ink rounded-5xl overflow-hidden shadow-hard-6")
    .style({ width: "min(94cqw, 120cqh)", aspectRatio: "1.3" })
    .onMount(animate("land"))
    .children(
      h.div
        .class("relative grid place-items-center border-r-3 border-ink transition-colors duration-1000")
        .style({ background: revealed ? ShadeColors.reveal : warmTray })
        .children(
          LampGlow(h, underLight(ShadeColors.hand, WarmLamp), revealed),
          LampBulb(h, "sunny", underLight(ShadeColors.hand, WarmLamp), s.sunLamp, revealed),
          h.span
            .class(tile, "w-[40%] mt-14", revealed && "outline-4 outline-offset-4 outline-sun")
            .style({ background: revealed ? round.paint : underLight(round.paint, WarmLamp) })
        ),
      h.div
        .class("relative grid place-items-center transition-colors duration-1000")
        .style({ background: revealed ? ShadeColors.reveal : coolTray })
        .children(
          LampGlow(h, underLight(ShadeColors.hand, CoolLamp), revealed),
          LampBulb(h, "moonlit", underLight(ShadeColors.hand, CoolLamp), s.moonLamp, revealed),
          h.div
            .class("grid gap-[3cqmin] mt-14", round.choices.length > 2 ? "grid-cols-2 w-[76%]" : "grid-cols-1 w-[40%]")
            .children(
              round.choices.map((choice, index) =>
                h.button
                  .key(`choice-${index}`)
                  .class(
                    tile,
                    "relative active:scale-90",
                    revealed && index === round.answer && "outline-4 outline-offset-4 outline-sun",
                    revealed && index === model.lampPick && index !== round.answer && "opacity-60"
                  )
                  .style({ background: revealed ? choice : underLight(choice, CoolLamp) })
                  .attrs({ type: "button", "aria-label": fill(s.tile, { number: index + 1 }) })
                  .disabled(revealed)
                  .on("click", SneakyShadesMessage.PickedLamp({ index }))
                  .onMount(animate(revealed && index === round.answer ? "pop" : "land"))
                  .children(revealed && index === round.answer && Sparkle(h, "-top-4 -right-4"))
              )
            ),
          !revealed && !model.seen.includes("lamp") && DemoHand(h, "tap", "left-1/2 top-1/2 -ml-8")
        )
    )
}

export const CraftStage = (h: H, model: SneakyShadesModel, round: CraftRound, text: Text) => {
  const s = strings(text)
  const frames: readonly [string, string] = [model.frames[0] ?? ShadeColors.frame, model.frames[1] ?? ShadeColors.frame]
  const power = Math.min(1, illusionStrength(round.center, frames[0], frames[1], config.contrastPull) / round.goal)
  const suggestion = model.hint
    ? bestFrameFor(round.palette, round.center, frames[model.side === 0 ? 1 : 0], config.contrastPull)
    : null
  if (model.joined) {
    return h.div
      .key(`craft-joined-${model.round}`)
      .class("grid place-items-center size-full")
      .children(Joined(h, [round.center, round.center], "bar"))
  }
  return h.div
    .key(`craft-${model.round}`)
    .class("flex flex-col items-center gap-[clamp(10px,3cqh,24px)] w-full")
    .onMount(animate("land"))
    .children(
      h.div.class("flex justify-center gap-[4cqw]").children(
        ([0, 1] as const).map((side) =>
          Frame(h, {
            key: `frame-${side}`,
            frame: frames[side],
            center: round.center,
            draggable: false,
            selected: model.side === side && !model.solved,
            onTap: SneakyShadesMessage.PickedFrameSide({ side }),
            label: side === 0 ? s.leftFrame : s.rightFrame
          })
        )
      ),
      h.div.class("flex flex-wrap justify-center gap-2.5 compact:gap-2").children(
        round.palette.map((color) =>
          h.button
            .key(color)
            .class(
              "size-14 rounded-full border-3 border-ink shadow-hard-3 compact:size-12",
              ui.press,
              frames[model.side] === color && "outline-4 outline-offset-2 outline-sun",
              suggestion === color && "outline-4 outline-offset-4 outline-sun motion-safe:animate-bounce"
            )
            .style({ background: color })
            .attrs({ type: "button", "aria-label": `${model.side === 0 ? s.leftFrame : s.rightFrame} ${color}` })
            .disabled(model.solved)
            .on("click", SneakyShadesMessage.PickedFrameColor({ color }))
        )
      ),
      h.div
        .class("flex items-center gap-2")
        .style({ width: "min(80cqw, 420px)" })
        .attrs({ role: "meter", "aria-label": s.magic, "aria-valuenow": String(Math.round(power * 100)) })
        .children(
          Icon(h, "sparkle", "size-7 flex-none"),
          h.div
            .class("relative flex-1 h-6 border-3 border-ink rounded-full bg-snow overflow-hidden")
            .children(
              h.span
                .class(
                  "absolute inset-y-0 left-0 rounded-full bg-[linear-gradient(90deg,var(--color-grape),var(--color-pink),var(--color-sun))] transition-[width] duration-500 motion-reduce:transition-none"
                )
                .style({ width: `${Math.round(power * 100)}%` })
            )
        )
    )
}

const Stars = (h: H, count: number) =>
  h.div
    .class("flex gap-2")
    .attr("aria-hidden", "true")
    .children(
      [0, 1, 2].map((index) =>
        h.svg
          .key(String(index))
          .class("size-[clamp(40px,12cqmin,84px)]", index < count ? "text-sun" : "text-snow")
          .attrs({ viewBox: "0 0 100 100" })
          .onMount(animate("pop"))
          .children(
            h.path.attrs({
              d: ShapePaths.star,
              fill: "currentColor",
              stroke: ShadeColors.ink,
              "stroke-width": "6",
              "stroke-linejoin": "round"
            })
          )
      )
    )

export const DoneStage = (h: H, level: number, stars: number, text: Text) =>
  h.div
    .key("done")
    .class(
      "flex flex-col items-center gap-[clamp(8px,3cqh,22px)] p-[clamp(16px,5cqmin,40px)] border-3 border-ink rounded-[32px] bg-card shadow-hard-8"
    )
    .style({ width: "min(90cqw, 560px)" })
    .onMount(animate("pop"))
    .attr("role", "status")
    .children(
      Stars(h, stars),
      h.p
        .class("m-0 font-display text-[clamp(1.6rem,7cqmin,3rem)] leading-tight text-center")
        .children(strings(text).finished),
      h.div
        .class("flex items-center gap-3 px-5 py-2 border-3 border-ink rounded-full bg-sun font-display text-[1.3rem]")
        .children(Icon(h, "eye", "size-7"), fill(strings(text).level, { level })),
      h.p.class("m-0 text-muted text-center text-[1.05rem]").children(fill(strings(text).reached, { level }))
    )
