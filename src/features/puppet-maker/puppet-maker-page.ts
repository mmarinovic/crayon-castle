import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { Celebrate } from "../../commands/celebrate.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { galleryImage, saveToGallery } from "../../commands/save-artwork.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { animate } from "../../components/game-kit/motion.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import type { IconName } from "../../components/icon.ts"
import { Icon } from "../../components/icon.ts"
import {
  EyeIds,
  GreetingIds,
  HairIds,
  HatIds,
  MouthIds,
  PuppetColorIds,
  PuppetInks,
  PuppetKindIds,
  PuppetTrims
} from "../../constants/puppet-maker.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  PuppetStepIds,
  greetingAt,
  isReady,
  nextStep,
  puppetSvg,
  stageParts,
  startPuppet,
  stepDone,
  surprisePuppet
} from "../../engine/puppet-maker.ts"
import type { Puppet, PuppetStep } from "../../engine/puppet-maker.ts"
import { nextSeed } from "../../engine/random.ts"
import { textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { svgCanvas } from "../../platform/images.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { button, titleFit } from "../../styles/ui.ts"
import { SvgParts } from "../../components/svg-parts.ts"
import { PuppetArt } from "./components/puppet-art.ts"
import {
  Game,
  PuppetMakerEvents,
  PuppetMakerMessage,
  PuppetMakerModel,
  config,
  strings
} from "./puppet-maker-message.ts"
import type { PuppetMakerMessage as Message } from "./puppet-maker-message.ts"

export const WaitForTalk = Command.make(
  "WaitForTalk",
  { mode: "switch", args: { talks: Schema.Number } },
  ({ talks }) =>
    Effect.sleep(Duration.millis(config.talkMs)).pipe(Effect.as(PuppetMakerMessage.CompletedWaitForTalk({ talks })))
)

export class SavePuppet extends Command.Service<SavePuppet>()("color/SavePuppet", {
  args: { svg: Schema.String, name: Schema.String },
  success: PuppetMakerMessage,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return ({ svg, name }) =>
        svgCanvas(svg, config.imageSize).pipe(
          Effect.flatMap((canvas) =>
            saveToGallery(gallery, { pictureId: appPictureId(Game), name, image: galleryImage(canvas) })
          ),
          Effect.match({
            onSuccess: ({ droppedOldest }) => PuppetMakerMessage.SucceededSavePuppet({ droppedOldest }),
            onFailure: () => PuppetMakerMessage.FailedSavePuppet()
          })
        )
    })
  )
}

const StepIcons: Readonly<Record<PuppetStep, IconName>> = {
  body: "puppet",
  eyes: "eye",
  mouth: "talk",
  hair: "squiggle",
  hat: "sparkle"
}

const fresh = (seed: number) => ({
  seed,
  phase: "build" as const,
  step: "body" as const,
  puppet: startPuppet(seed),
  talks: 0,
  talking: false,
  finished: false,
  notice: null
})

export const greetingText = (text: Text, seed: number, talks: number): string => {
  const id = GreetingIds[greetingAt(seed, talks, GreetingIds.length)] ?? "hello"
  return strings(text).greetings[id]
}

const advance = (step: PuppetStep): PuppetStep => nextStep(step) ?? step

export const PuppetMakerPageNoDeps = Html.component({
  name: "PuppetMakerPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: PuppetMakerModel,
  message: PuppetMakerMessage,
  events: PuppetMakerEvents,
  restore: (model) => ({ ...model, talking: false })
}).make({
  init: ($) => $.set(fresh(0)).run(rollSeed(PuppetMakerMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.set(fresh(seed)),
    ClickedBack: ($) => $.emit(PuppetMakerEvents.RequestedBack()),
    PickedStep: ($, { step }) => ($.model.phase !== "build" ? $.model : $.evolve({ step })),
    PickedKind: ($, { kind }) =>
      $.evolve({ puppet: { ...$.model.puppet, kind } }).run(...cueIf($.props.preferences.sound, "pop")),
    PickedColor: ($, { color }) =>
      $.evolve({ puppet: { ...$.model.puppet, color } }).run(...cueIf($.props.preferences.sound, "pop")),
    PickedEyes: ($, { eyes }) =>
      $.evolve({ puppet: { ...$.model.puppet, eyes }, step: advance("eyes") }).run(
        ...cueIf($.props.preferences.sound, "pop")
      ),
    PickedMouth: ($, { mouth }) =>
      $.evolve({ puppet: { ...$.model.puppet, mouth }, step: advance("mouth") }).run(
        ...cueIf($.props.preferences.sound, "pop")
      ),
    PickedHair: ($, { hair }) =>
      $.evolve({ puppet: { ...$.model.puppet, hair }, step: advance("hair") }).run(
        ...cueIf($.props.preferences.sound, "pop")
      ),
    PickedHat: ($, { hat }) =>
      $.evolve({ puppet: { ...$.model.puppet, hat } }).run(...cueIf($.props.preferences.sound, "pop")),
    ClickedNext: ($) => $.evolve({ step: advance($.model.step) }),
    ClickedSurprise: ($) => {
      const seed = nextSeed($.model.seed)
      return $.evolve({ seed, puppet: surprisePuppet(seed), step: "hat" }).run(
        ...cueIf($.props.preferences.sound, "pop")
      )
    },
    ClickedShow: ($) =>
      $.model.phase !== "build" || !isReady($.model.puppet)
        ? $.model
        : $.evolve({ phase: "show", talks: 0, talking: false }).run(...cueIf($.props.preferences.sound, "fanfare")),
    ClickedChange: ($) => $.evolve({ phase: "build", talking: false, finished: false, notice: null }),
    TappedPuppet: ($) => {
      if ($.model.phase !== "show" || $.model.finished) {
        return $.model
      }
      const talks = $.model.talks + 1
      const prefs = $.props.preferences
      const words = greetingText(textFor(prefs.language), $.model.seed, $.model.talks)
      const step = $.evolve({ talks, talking: true }).run(WaitForTalk.make({ talks }))
      return prefs.voice
        ? step.run(SpeakWords.make({ words, language: prefs.language, delay: Duration.millis(config.speakDelayMs) }))
        : step
    },
    CompletedWaitForTalk: ($, { talks }) => (talks !== $.model.talks ? $.model : $.evolve({ talking: false })),
    ClickedBow: ($) =>
      $.model.phase !== "show" || $.model.finished
        ? $.model
        : $.evolve({ finished: true, talking: false, notice: null }).run(
            SavePuppet.make({
              svg: puppetSvg($.model.puppet, config.imageSize),
              name: textFor($.props.preferences.language).strings.apps[Game].name
            }),
            ...cueIf($.props.preferences.sound, "fanfare"),
            Celebrate.make({})
          ),
    SucceededSavePuppet: ($, { droppedOldest }) => {
      const text = textFor($.props.preferences.language)
      return $.evolve({ notice: droppedOldest ? text.strings.ui.galleryFull : strings(text).saved })
    },
    FailedSavePuppet: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    ClickedAgain: ($) => $.set(fresh(nextSeed($.model.seed)))
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const puppet = model.puppet
    const tip =
      model.phase === "show"
        ? model.talks === 0
          ? s.tipShow
          : s.tipBow
        : isReady(puppet) && model.step === "hat"
          ? s.tipReady
          : s.tips[model.step]
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: tip, preferences: h.props.preferences }
          })
        )
    ]
    const option = (key: string, label: string, pressed: boolean, preview: Puppet, message: Message) =>
      h.button
        .key(key)
        .class(
          button("plain"),
          "justify-center w-[clamp(58px,min(11cqw,21cqh),170px)] aspect-[200/270] min-h-0 px-[4px] py-[4px] tall:w-[clamp(58px,min(13cqw,17cqh),104px)]",
          pressed && "bg-sun"
        )
        .attrs({ type: "button", "aria-label": label, "aria-pressed": String(pressed) })
        .on("click", message)
        .children(PuppetArt(h, { puppet: preview, talking: false }))
    const options =
      model.step === "body"
        ? [
            h.div
              .key("kinds")
              .class("col-span-2 flex flex-wrap justify-center gap-2")
              .children(
                PuppetKindIds.map((kind) =>
                  option(
                    kind,
                    s.kinds[kind],
                    puppet.kind === kind,
                    { ...puppet, kind },
                    PuppetMakerMessage.PickedKind({ kind })
                  )
                )
              ),
            h.div
              .key("colors")
              .class(
                "col-span-2 grid grid-cols-3 justify-items-center gap-2 tall:flex tall:flex-wrap tall:justify-center"
              )
              .attrs({ role: "group", "aria-label": s.colorsLabel })
              .children(
                PuppetColorIds.map((color) =>
                  h.button
                    .key(color)
                    .class(
                      "size-[clamp(44px,min(6cqw,11cqh),96px)] tall:size-[clamp(44px,min(8cqw,9cqh),56px)] border-3 border-ink rounded-full shadow-hard-2 transition-transform duration-120 active:scale-95 motion-reduce:transition-none",
                      puppet.color === color && "-translate-y-1 outline-4 outline-offset-2 outline-sun"
                    )
                    .style({ background: PuppetInks[color] })
                    .attrs({
                      type: "button",
                      "aria-label": s.colors[color],
                      "aria-pressed": String(puppet.color === color)
                    })
                    .on("click", PuppetMakerMessage.PickedColor({ color }))
                )
              )
          ]
        : model.step === "eyes"
          ? EyeIds.map((eyes) =>
              option(
                eyes,
                s.eyes[eyes],
                puppet.eyes === eyes,
                { ...puppet, eyes },
                PuppetMakerMessage.PickedEyes({ eyes })
              )
            )
          : model.step === "mouth"
            ? MouthIds.map((mouth) =>
                option(
                  mouth,
                  s.mouths[mouth],
                  puppet.mouth === mouth,
                  { ...puppet, mouth },
                  PuppetMakerMessage.PickedMouth({ mouth })
                )
              )
            : model.step === "hair"
              ? HairIds.map((hair) =>
                  option(
                    hair,
                    s.hair[hair],
                    puppet.hair === hair,
                    { ...puppet, hair },
                    PuppetMakerMessage.PickedHair({ hair })
                  )
                )
              : HatIds.map((hat) =>
                  option(
                    hat,
                    s.hats[hat],
                    puppet.hat === hat,
                    { ...puppet, hat },
                    PuppetMakerMessage.PickedHat({ hat })
                  )
                )
    const tabs = h.div
      .key("steps")
      .class("flex flex-wrap justify-center gap-[clamp(4px,1cqw,8px)]")
      .attrs({ role: "group", "aria-label": s.stepsLabel })
      .children(
        PuppetStepIds.map((step) =>
          h.button
            .key(step)
            .class(
              button("plain", "gap-1"),
              "min-h-11 px-2.5 text-[0.95rem] narrow:px-2 narrow:text-[0.85rem]",
              model.step === step && "bg-sun"
            )
            .attrs({ type: "button", "aria-pressed": String(model.step === step), "aria-label": s.steps[step] })
            .on("click", PuppetMakerMessage.PickedStep({ step }))
            .children(
              Icon(h, StepIcons[step], "size-5 flex-none"),
              h.span.class("compact:sr-only").children(s.steps[step]),
              stepDone(puppet, step) && step !== "body" && Icon(h, "check", "size-4 flex-none text-mint")
            )
        )
      )
    const build = h.div
      .key("build")
      .class("flex flex-col items-center justify-between gap-[1.5cqh] size-full py-[1cqh]")
      .children(
        tabs,
        h.div
          .class("flex-1 min-h-0 w-full flex items-center justify-center gap-[3cqw] tall:flex-col tall:gap-[1.5cqh]")
          .children(
            h.div
              .key(`preview-${puppet.kind}`)
              .class("relative self-stretch min-h-0 min-w-0 aspect-[200/270] tall:aspect-auto tall:flex-1 tall:w-full")
              .children(
                h.div
                  .class(
                    "absolute inset-y-0 left-1/2 -translate-x-1/2 h-full max-w-full aspect-[200/270] p-2 border-3 border-ink rounded-5xl bg-card shadow-hard-5"
                  )
                  .attrs({ role: "img", "aria-label": s.yourPuppet })
                  .children(PuppetArt(h, { puppet, talking: false }))
              ),
            h.div
              .key(`options-${model.step}`)
              .class(
                "grid grid-cols-2 place-items-center content-center gap-[clamp(6px,1.4cqw,12px)] tall:flex tall:flex-wrap tall:items-center tall:justify-center tall:w-full"
              )
              .attrs({ role: "group", "aria-label": s.steps[model.step] })
              .children(options)
          )
      )
    const greeting = model.talks > 0 ? greetingText(text, model.seed, model.talks - 1) : null
    const show = h.div
      .key("show")
      .class("relative size-full overflow-hidden border-3 border-ink rounded-5xl shadow-hard-5")
      .style({ background: PuppetTrims.backdrop })
      .children(
        h.svg
          .class("absolute inset-0 size-full pointer-events-none")
          .attrs({ viewBox: "0 0 400 300", preserveAspectRatio: "none", "aria-hidden": "true" })
          .children(SvgParts(h, stageParts)),
        greeting !== null &&
          h.p
            .key(`say-${model.talks}`)
            .class(
              "absolute top-[9%] left-1/2 -translate-x-1/2 z-10 m-0 w-max max-w-[70%] px-4 py-2 border-3 border-ink rounded-3xl bg-card font-display text-[clamp(1rem,3.4cqh,1.6rem)] leading-tight text-center shadow-hard-3 motion-safe:animate-swirl"
            )
            .attrs({ role: "status" })
            .children(greeting),
        h.button
          .key(`puppet-${model.talks}`)
          .class(
            "absolute bottom-0 left-1/2 -translate-x-1/2 h-[72%] aspect-[200/270] p-0 border-0 bg-transparent cursor-pointer"
          )
          .attrs({ type: "button", "aria-label": s.tapPuppet })
          .on("click", PuppetMakerMessage.TappedPuppet())
          .children(
            h.span
              .class("block size-full [transform-box:fill-box] origin-bottom")
              .onMount(animate(model.talks === 0 ? "rise" : "hop"))
              .children(PuppetArt(h, { puppet, talking: model.talking }))
          )
      )
    const stage = [
      model.phase === "build" ? build : show,
      model.finished &&
        FinishCard(h, {
          look: "spotlight",
          title: s.finished,
          detail: model.notice,
          art: [
            h.span
              .key("puppet")
              .class("block w-20 aspect-[200/270] motion-safe:animate-bounce narrow:w-16")
              .children(PuppetArt(h, { puppet, talking: false }))
          ],
          actions: [
            PanelButton(h, {
              icon: "play",
              label: s.again,
              message: PuppetMakerMessage.ClickedAgain(),
              tone: "primary",
              big: true
            }),
            PanelButton(h, {
              icon: "grid",
              label: s.done,
              message: PuppetMakerMessage.ClickedBack(),
              tone: "done",
              big: true
            })
          ]
        })
    ]
    const actions =
      model.phase === "build"
        ? [
            model.step !== "hat"
              ? PanelButton(h, {
                  icon: "play",
                  label: s.next,
                  message: PuppetMakerMessage.ClickedNext(),
                  iconOnlyWhenTall: true,
                  disabled: model.step !== "body" && !stepDone(puppet, model.step)
                })
              : null,
            PanelButton(h, {
              icon: "dice",
              label: s.surprise,
              message: PuppetMakerMessage.ClickedSurprise(),
              iconOnlyWhenTall: true
            }),
            PanelButton(h, {
              icon: "sparkle",
              label: s.show,
              message: PuppetMakerMessage.ClickedShow(),
              tone: "done",
              big: true,
              glow: isReady(puppet),
              disabled: !isReady(puppet)
            })
          ]
        : [
            PanelButton(h, {
              icon: "check",
              label: s.bow,
              message: PuppetMakerMessage.ClickedBow(),
              tone: "done",
              big: true,
              glow: model.talks > 0 && !model.finished,
              disabled: model.finished
            }),
            PanelButton(h, { icon: "pen", label: s.change, message: PuppetMakerMessage.ClickedChange() })
          ]
    const side = [
      Bubble(h, {
        key: `tip-${model.phase}-${model.step}-${model.talks > 0}`,
        tone: model.phase === "show" ? "bg-mint" : "bg-butter",
        icon: "puppet",
        children: [tip]
      }),
      h.div.key("actions").class("flex flex-col gap-2 tall:flex-row").children(actions)
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const PuppetMakerPage = PuppetMakerPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(SavePuppet.layer, PlayCue.layer))
)
