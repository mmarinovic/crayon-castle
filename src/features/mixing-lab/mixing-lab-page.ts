import { Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { Icon } from "../../components/icon.ts"
import { GameHeader } from "../../components/game-header.ts"
import type { IconName } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { MixChallenges } from "../../constants/mixing.ts"
import { MaxPaintDrops, PaintCorners } from "../../constants/palette.ts"
import { Preferences, withCustomColor } from "../../domain/preferences.ts"
import { addDrop, colorDistance, dropCount, mixPaint, nextStep, NoDrops } from "../../engine/mix.ts"
import type { Drops } from "../../engine/mix.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { button } from "../../styles/ui.ts"
import { KeptColors } from "./components/kept-colors.ts"
import { PaintBottles } from "./components/paint-bottles.ts"
import { PotStage } from "./components/pot-stage.ts"
import { DropsSchema, KeptColor, LabMode, MixingLabEvents, MixingLabMessage } from "./mixing-lab-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"

const NextStepSchema = Schema.NullOr(Schema.Literals(["red", "yellow", "blue", "white", "black", "empty"]))

const targetOf = (level: number): string =>
  mixPaint({ ...NoDrops, ...MixChallenges[level % MixChallenges.length]?.recipe }, PaintCorners) ?? PaintCorners.white

const distanceTo = (drops: Drops, target: string): number =>
  colorDistance(mixPaint(drops, PaintCorners) ?? PaintCorners.white, target)

const keep = (kept: ReadonlyArray<KeptColor>, drops: Drops): ReadonlyArray<KeptColor> => {
  const color = mixPaint(drops, PaintCorners)
  return color === null
    ? kept
    : [{ color, drops }, ...kept.filter((item) => item.color !== color)].slice(0, AppConfig.mixingLab.keptColors)
}

const search = {
  limit: MaxPaintDrops,
  lookahead: AppConfig.mixingLab.hintLookahead,
  matchDistance: AppConfig.mixingLab.matchDistance
}

const ModeButton = (h: Html.H<MixingLabMessage>, mode: LabMode, current: LabMode, icon: IconName, label: string) =>
  h.button
    .class(button("plain", "gap-2"), "min-h-14 text-[1.1rem]", mode === current && "bg-sun")
    .attrs({ type: "button", "aria-pressed": String(mode === current) })
    .on("click", MixingLabMessage.PickedMode({ mode }))
    .children(Icon(h, icon), label)

const Progress = (h: Html.H<MixingLabMessage>, done: number, text: Text) =>
  h.div
    .class("flex flex-wrap justify-center gap-1.5")
    .attrs({ role: "img", "aria-label": fill(text.strings.ui.mixProgress, { done, total: MixChallenges.length }) })
    .children(
      MixChallenges.map((challenge, index) =>
        h.span
          .key(challenge.id)
          .class("size-5 border-2 border-ink rounded-full", index < done ? "bg-sun" : "bg-card")
          .style(index < done ? { background: targetOf(index) } : {})
      )
    )

const ActionButton = (
  h: Html.H<MixingLabMessage>,
  options: {
    readonly icon: IconName
    readonly label: string
    readonly message: MixingLabMessage
    readonly tone?: "plain" | "primary" | "done" | "warn"
    readonly disabled?: boolean
    readonly glow?: boolean
  }
) =>
  h.button
    .class(
      button(options.tone ?? "plain", "gap-2"),
      "min-h-14 text-[1.05rem] disabled:opacity-40",
      options.glow === true && "outline-4 outline-offset-4 outline-sun motion-safe:animate-bounce"
    )
    .attr("type", "button")
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(Icon(h, options.icon), options.label)

export const MixingLabPage = Html.component({
  name: "MixingLabPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    mode: LabMode,
    drops: DropsSchema,
    level: Schema.Number,
    solved: Schema.Boolean,
    hint: NextStepSchema,
    kept: Schema.Array(KeptColor),
    notice: Schema.NullOr(Schema.String)
  }),
  message: MixingLabMessage,
  events: MixingLabEvents
}).make({
  init: () => ({
    mode: "challenge",
    drops: NoDrops,
    level: 0,
    solved: false,
    hint: null,
    kept: [],
    notice: null
  }),
  update: {
    PickedMode: ($, { mode }) => $.evolve({ mode, drops: NoDrops, solved: false, hint: null, notice: null }),
    AddedDrop: ($, { pigment }) => {
      const challenge = $.model.mode === "challenge"
      if (challenge && $.model.solved) {
        return $.model
      }
      const drops = addDrop($.model.drops, pigment, MaxPaintDrops)
      const solved = challenge && distanceTo(drops, targetOf($.model.level)) < AppConfig.mixingLab.matchDistance
      const step = $.evolve({
        drops,
        solved,
        hint: null,
        notice: null,
        kept: (kept) => (solved ? keep(kept, drops) : kept)
      })
      const sounded = step.run(...cueIf($.props.preferences.sound, solved ? "fanfare" : "blip"))
      return solved ? sounded.run(Celebrate.make({})) : sounded
    },
    ClickedEmpty: ($) => $.evolve({ drops: NoDrops, hint: null, notice: null }),
    ClickedHint: ($) => $.evolve({ hint: nextStep($.model.drops, targetOf($.model.level), PaintCorners, search) }),
    ClickedNext: ($) =>
      $.evolve({
        level: ($.model.level + 1) % MixChallenges.length,
        drops: NoDrops,
        solved: false,
        hint: null,
        notice: null
      }),
    ClickedKeep: ($) => $.evolve({ kept: (kept) => keep(kept, $.model.drops) }),
    PickedKept: ($, { index }) => {
      const item = $.model.kept[index]
      return item === undefined
        ? $.model
        : $.evolve({ mode: "free", drops: item.drops, solved: false, hint: null, notice: null })
    },
    ClickedUseColor: ($) => {
      const color = mixPaint($.model.drops, PaintCorners)
      const change = color === null ? null : withCustomColor($.props.preferences, color)
      return change === null
        ? $.model
        : $.evolve({
            notice: textFor($.props.preferences.language).strings.ui.mixAdded,
            kept: (kept) => keep(kept, $.model.drops)
          }).emit(
            MixingLabEvents.RequestedPreferences({
              preferences: { ...$.props.preferences, ...change, finish: "plain" }
            })
          )
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const challenge = model.mode === "challenge"
    const target = challenge ? targetOf(model.level) : null
    const color = mixPaint(model.drops, PaintCorners)
    const count = dropCount(model.drops)
    const distance = target === null ? null : distanceTo(model.drops, target)
    const feeling =
      distance === null
        ? null
        : model.solved
          ? "solved"
          : count > 0 && distance < AppConfig.mixingLab.closeDistance
            ? "close"
            : "far"
    return h.main
      .class("flex flex-col gap-6 max-w-[960px] mx-auto pt-3.5 pb-16 pl-(--gutter-left) pr-(--gutter-right)")
      .children(
        GameHeader(h, {
          text,
          title: text.strings.apps["mixing-lab"].name,
          speak: {
            text: challenge ? text.strings.ui.mixTarget : text.strings.apps["mixing-lab"].hint,
            preferences: h.props.preferences
          }
        }),
        h.div
          .class("flex flex-wrap justify-center gap-3")
          .children(
            ModeButton(h, "challenge", model.mode, "sparkle", text.strings.ui.mixChallenge),
            ModeButton(h, "free", model.mode, "pot", text.strings.ui.mixFree)
          ),
        challenge && Progress(h, model.level + (model.solved ? 1 : 0), text),
        PotStage(h, { target, color, count, feeling }, text),
        h.p
          .class("m-0 min-h-7 text-center font-display text-[1.3rem]")
          .attr("role", "status")
          .children(
            model.notice ??
              (feeling === "solved"
                ? text.strings.ui.mixSolved
                : feeling === "close"
                  ? text.strings.ui.mixClose
                  : count >= MaxPaintDrops
                    ? text.strings.ui.mixFull
                    : "")
          ),
        PaintBottles(
          h,
          { drops: model.drops, hint: model.hint, locked: challenge && model.solved, full: count >= MaxPaintDrops },
          text
        ),
        h.div.class("flex flex-wrap justify-center gap-3").children(
          challenge && model.solved
            ? ActionButton(h, {
                icon: "sparkle",
                label: text.strings.ui.mixNext,
                message: MixingLabMessage.ClickedNext(),
                tone: "primary"
              })
            : challenge &&
                ActionButton(h, {
                  icon: "bulb",
                  label: text.strings.ui.mixHint,
                  message: MixingLabMessage.ClickedHint()
                }),
          ActionButton(h, {
            icon: "trash",
            label: text.strings.ui.mixEmpty,
            message: MixingLabMessage.ClickedEmpty(),
            disabled: count === 0,
            glow: model.hint === "empty"
          }),
          !challenge &&
            ActionButton(h, {
              icon: "heart",
              label: text.strings.ui.mixKeep,
              message: MixingLabMessage.ClickedKeep(),
              disabled: color === null
            }),
          ActionButton(h, {
            icon: "fill",
            label: text.strings.ui.mixUseColor,
            message: MixingLabMessage.ClickedUseColor(),
            tone: "done",
            disabled: color === null
          })
        ),
        KeptColors(h, model.kept, text)
      )
  }
})

export const MixingLabPageLive = MixingLabPage.pipe(Component.provide(PlayCue.layer))
