import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Schema, Stream } from "effect"
import { animate } from "../../../components/game-kit/motion.ts"
import { feelOf, moodMatch, moodStars, musicFor } from "../../../engine/mood-stage.ts"
import type { MusicParams } from "../../../engine/mood-stage.ts"
import type { Text } from "../../../i18n/text.ts"
import { MoodStageMusic } from "../../../services/mood-stage-music.ts"
import { ui } from "../../../styles/ui.ts"
import { MoodStageMessage, shownLook } from "../mood-stage-message.ts"
import type { MoodStageModel } from "../mood-stage-message.ts"
import { MoodFace, StageView } from "./stage-art.ts"

type H = Html.H<MoodStageMessage>

const MusicArgs = Schema.Struct({
  tempo: Schema.Number,
  scale: Schema.Literals(["major", "pentatonic", "minor", "dorian", "whole"]),
  voice: Schema.Literals(["marimba", "bells", "musicBox", "pad", "cello"]),
  root: Schema.Number,
  density: Schema.Number,
  brightness: Schema.Number,
  rain: Schema.Number
})

const PlayStageMusic = Mount.makeStream(
  "PlayStageMusic",
  { args: { music: MusicArgs, on: Schema.Boolean } },
  (_node: HTMLElement, args, changes) =>
    Stream.callback<never, never, MoodStageMusic>(
      Effect.fnUntraced(function* () {
        const music = yield* MoodStageMusic
        yield* Effect.acquireRelease(args.on ? music.start(args.music) : Effect.void, () => music.stop)
        yield* Stream.runForEach(changes, (next) =>
          next.on ? music.start(next.music).pipe(Effect.andThen(music.update(next.music))) : music.stop
        ).pipe(Effect.forkScoped)
      })
    )
)

const FaceBadge = (h: H, model: MoodStageModel, text: Text) => {
  const s = text.strings.games["mood-stage"]
  const stars = moodStars(moodMatch(feelOf(shownLook(model)), model.mood))
  return h.div
    .class("absolute top-[3%] left-[3%] z-10 flex flex-col items-center gap-1 w-[clamp(64px,20%,120px)]")
    .children(
      h.button
        .key(`face-${model.mood}-${model.faceKey}`)
        .class(
          "relative grid place-items-center w-full aspect-square p-1.5 border-3 border-ink rounded-full bg-card shadow-hard-3",
          ui.press
        )
        .attrs({ type: "button", "aria-label": `${s.hearFace}: ${s.moods[model.mood]}`, title: s.moods[model.mood] })
        .on("click", MoodStageMessage.ClickedFace())
        .onMount(animate("wobble"))
        .children(MoodFace(h, model.mood)),
      h.div
        .key(`stars-${stars}`)
        .class("flex gap-0.5 px-1.5 py-0.5 border-2 border-ink rounded-full bg-card")
        .attrs({ role: "img", "aria-label": `${s.match}: ${stars}/3` })
        .onMount(animate("pop"))
        .children(
          [0, 1, 2].map((index) =>
            h.span
              .key(String(index))
              .class("grid place-items-center", index < stars ? "text-sun" : "text-snow")
              .children(
                h.svg
                  .class("size-[clamp(12px,3.2cqmin,20px)]")
                  .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
                  .children(
                    h.path.attrs({
                      d: "M12 2l3 7 7 .6-5.4 4.6 1.7 7L12 17.4 5.7 21.2l1.7-7L2 9.6 9 9z",
                      fill: "currentColor",
                      stroke: "currentColor",
                      "stroke-width": "1"
                    })
                  )
              )
          )
        )
    )
}

export const StageBoard = (h: H, model: MoodStageModel, text: Text, sound: boolean) => {
  const s = text.strings.games["mood-stage"]
  const look = shownLook(model)
  const music: MusicParams = musicFor(feelOf(look))
  const stars = moodStars(moodMatch(feelOf(look), model.mood))
  return h.div.class("relative w-[min(100cqw-10px,100cqh-10px)] aspect-square max-w-full").children(
    h.div
      .class(
        "absolute inset-0 overflow-hidden border-4 border-ink rounded-4xl bg-card shadow-hard-6 select-none [-webkit-touch-callout:none]",
        stars === 3 && "outline-4 outline-offset-4 outline-sun"
      )
      .onMount(PlayStageMusic({ music, on: sound }))
      .children(
        model.playing === null && !model.finishedOpen
          ? StageView(h, {
              look,
              id: "stage-sky",
              label: s.stage,
              onTap: (key: string) => MoodStageMessage.TappedStage({ key })
            })
          : StageView(h, { look, id: "stage-sky", label: s.stage })
      ),
    FaceBadge(h, model, text),
    model.unlocked &&
      h.p
        .key("unlocked")
        .class(
          "absolute left-1/2 bottom-[5%] -translate-x-1/2 w-max max-w-[88%] m-0 px-4 py-2 border-3 border-ink rounded-full bg-sun font-display text-[1.05rem] text-center shadow-hard-3 pointer-events-none"
        )
        .attr("role", "status")
        .onMount(animate("pop"))
        .children(s.unlocked)
  )
}
