import { Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Celebrate } from "../../commands/celebrate.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { MixChallenges } from "../../constants/mixing.ts"
import { MaxPaintDrops, PaintCorners } from "../../constants/palette.ts"
import { Preferences, withCustomColor } from "../../domain/preferences.ts"
import { addDrop, colorDistance, dropCount, mixPaint, nextStep, NoDrops } from "../../engine/mix.ts"
import type { Drops } from "../../engine/mix.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { button, titleFit } from "../../styles/ui.ts"
import { KeptColors } from "./components/kept-colors.ts"
import { ModeSwitch } from "./components/mode-switch.ts"
import { PaintBottles } from "./components/paint-bottles.ts"
import { PotStage } from "./components/pot-stage.ts"
import { DropsSchema, KeptColor, LabMode, MixingLabEvents, MixingLabMessage } from "./mixing-lab-message.ts"

const config = AppConfig.mixingLab

const NextStepSchema = Schema.NullOr(Schema.Literals(["red", "yellow", "blue", "white", "black", "empty"]))

const challengeAt = (level: number) => MixChallenges[level % MixChallenges.length] ?? MixChallenges[0]

const targetOf = (level: number): string =>
  mixPaint({ ...NoDrops, ...challengeAt(level)?.recipe }, PaintCorners) ?? PaintCorners.white

const distanceTo = (drops: Drops, target: string): number =>
  colorDistance(mixPaint(drops, PaintCorners) ?? PaintCorners.white, target)

const madeText = (text: Text, level: number): string => {
  const challenge = challengeAt(level)
  return challenge === undefined
    ? text.strings.ui.mixSolved
    : fill(text.strings.ui.mixMade, { color: text.strings.ui.mixNames[challenge.id] })
}

const keep = (kept: ReadonlyArray<KeptColor>, drops: Drops): ReadonlyArray<KeptColor> => {
  const color = mixPaint(drops, PaintCorners)
  return color === null
    ? kept
    : [{ color, drops }, ...kept.filter((item) => item.color !== color)].slice(0, config.keptColors)
}

const search = {
  limit: MaxPaintDrops,
  lookahead: config.hintLookahead,
  matchDistance: config.matchDistance
}

const Progress = (h: Html.H<MixingLabMessage>, done: number, text: Text) =>
  h.div
    .key("progress")
    .class("flex flex-wrap justify-center gap-1.5")
    .attrs({ role: "img", "aria-label": fill(text.strings.ui.mixProgress, { done, total: MixChallenges.length }) })
    .children(
      MixChallenges.map((challenge, index) =>
        h.span
          .key(challenge.id)
          .class("size-5 border-2 border-ink rounded-full tall:size-4", index < done ? "bg-sun" : "bg-card")
          .style(index < done ? { background: targetOf(index) } : {})
      )
    )

export const MixingLabPage = Html.component({
  name: "MixingLabPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    mode: LabMode,
    drops: DropsSchema,
    level: Schema.Number,
    solved: Schema.Boolean,
    finished: Schema.Boolean,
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
    finished: false,
    hint: null,
    kept: [],
    notice: null
  }),
  update: {
    PickedMode: ($, { mode }) =>
      $.evolve({ mode, drops: NoDrops, solved: false, finished: false, hint: null, notice: null }),
    AddedDrop: ($, { pigment }) => {
      const challenge = $.model.mode === "challenge"
      if (challenge && $.model.solved) {
        return $.model
      }
      const drops = addDrop($.model.drops, pigment, MaxPaintDrops)
      const solved = challenge && distanceTo(drops, targetOf($.model.level)) < config.matchDistance
      const finished = solved && $.model.level === MixChallenges.length - 1
      const preferences = $.props.preferences
      const step = $.evolve({
        drops,
        solved,
        finished,
        hint: null,
        notice: null,
        kept: (kept) => (solved ? keep(kept, drops) : kept)
      })
      const sounded = step.run(...cueIf(preferences.sound, solved ? "fanfare" : "blip"))
      return solved
        ? sounded.run(
            Celebrate.make({}),
            ...(preferences.voice
              ? [
                  SpeakWords.make({
                    words: madeText(textFor(preferences.language), $.model.level),
                    language: preferences.language
                  })
                ]
              : [])
          )
        : sounded
    },
    ClickedEmpty: ($) => $.evolve({ drops: NoDrops, hint: null, notice: null }),
    ClickedHint: ($) => $.evolve({ hint: nextStep($.model.drops, targetOf($.model.level), PaintCorners, search) }),
    ClickedNext: ($) =>
      $.evolve({
        level: ($.model.level + 1) % MixChallenges.length,
        drops: NoDrops,
        solved: false,
        finished: false,
        hint: null,
        notice: null
      }),
    ClickedAgain: ($) =>
      $.evolve({
        mode: "challenge",
        level: 0,
        drops: NoDrops,
        solved: false,
        finished: false,
        hint: null,
        notice: null
      }),
    ClickedKeep: ($) => $.evolve({ kept: (kept) => keep(kept, $.model.drops) }),
    PickedKept: ($, { index }) => {
      const item = $.model.kept[index]
      return item === undefined
        ? $.model
        : $.evolve({ mode: "free", drops: item.drops, solved: false, finished: false, hint: null, notice: null })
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
    const preferences = h.props.preferences
    const text = textFor(preferences.language)
    const ui = text.strings.ui
    const challenge = model.mode === "challenge"
    const target = challenge ? targetOf(model.level) : null
    const color = mixPaint(model.drops, PaintCorners)
    const count = dropCount(model.drops)
    const full = count >= MaxPaintDrops
    const distance = target === null ? null : distanceTo(model.drops, target)
    const feeling =
      distance === null
        ? null
        : model.solved
          ? "solved"
          : count > 0 && distance < config.closeDistance
            ? "close"
            : "far"
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps["mixing-lab"].name,
            speak: { text: challenge ? ui.mixTarget : ui.mixFreeTip, preferences }
          })
        )
    ]
    const stage = [
      PotStage(h, { target, color, drops: model.drops, count, feeling }, text),
      model.finished &&
        FinishCard(h, {
          look: "spotlight",
          title: ui.mixAllMade,
          art: [
            h.div
              .key("made")
              .class("flex flex-wrap justify-center gap-1.5 max-w-[260px]")
              .children(
                MixChallenges.map((item, index) =>
                  h.span
                    .key(item.id)
                    .class("block size-8 border-2 border-ink rounded-full motion-safe:animate-bounce")
                    .style({ background: targetOf(index) })
                )
              )
          ],
          actions: [
            PanelButton(h, {
              icon: "play",
              label: ui.mixPlayAgain,
              message: MixingLabMessage.ClickedAgain(),
              tone: "primary",
              big: true
            }),
            PanelButton(h, {
              icon: "pot",
              label: ui.mixFree,
              message: MixingLabMessage.PickedMode({ mode: "free" }),
              tone: "done",
              big: true
            })
          ]
        })
    ]
    const bubble =
      model.notice !== null
        ? Bubble(h, { key: "notice", tone: "bg-mint", icon: "fill", children: [model.notice] })
        : feeling === "solved"
          ? Bubble(h, {
              key: `solved-${model.level}`,
              tone: "bg-mint",
              icon: "sticker",
              children: [madeText(text, model.level)]
            })
          : full
            ? Bubble(h, { key: "full", tone: "bg-blush", icon: "trash", children: [ui.mixFull] })
            : feeling === "close"
              ? Bubble(h, { key: "close", tone: "bg-sun", icon: "drop", children: [ui.mixClose] })
              : Bubble(h, {
                  key: challenge ? `ask-${model.level}` : "free",
                  tone: "bg-butter",
                  icon: "pot",
                  children: [challenge ? ui.mixTarget : ui.mixFreeTip]
                })
    const actions = h.div
      .key("actions")
      .class("flex flex-wrap gap-2")
      .children(
        challenge
          ? model.solved
            ? h.div
                .key("next")
                .class("flex flex-1 rounded-2xl motion-safe:animate-nudge")
                .children(
                  PanelButton(h, {
                    icon: "sparkle",
                    label: ui.mixNext,
                    message: MixingLabMessage.ClickedNext(),
                    tone: "primary"
                  })
                )
            : PanelButton(h, { icon: "bulb", label: ui.mixHint, message: MixingLabMessage.ClickedHint() })
          : PanelButton(h, {
              icon: "heart",
              label: ui.mixKeep,
              message: MixingLabMessage.ClickedKeep(),
              disabled: color === null
            }),
        h.button
          .key("empty")
          .class(
            button("plain", "justify-center"),
            "flex-none size-14 p-0 disabled:opacity-40 tall:size-13",
            model.hint === "empty" && "outline-4 outline-offset-2 outline-sun motion-safe:animate-nudge"
          )
          .attrs({ type: "button", "aria-label": ui.mixEmpty, title: ui.mixEmpty })
          .disabled(count === 0)
          .on("click", MixingLabMessage.ClickedEmpty())
          .children(Icon(h, "trash", "size-6")),
        h.div
          .key("use")
          .class("flex basis-full tall:basis-auto tall:flex-none")
          .children(
            PanelButton(h, {
              icon: "fill",
              label: ui.mixUseColor,
              iconOnlyWhenTall: true,
              message: MixingLabMessage.ClickedUseColor(),
              tone: "done",
              disabled: color === null
            })
          )
      )
    const side = [
      ModeSwitch(h, model.mode, text),
      bubble,
      PaintBottles(h, { drops: model.drops, hint: model.hint, locked: challenge && model.solved, full }, text),
      actions,
      challenge ? Progress(h, model.level + (model.solved ? 1 : 0), text) : KeptColors(h, model.kept, text)
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const MixingLabPageLive = MixingLabPage.pipe(Component.provide(PlayCue.layer))
