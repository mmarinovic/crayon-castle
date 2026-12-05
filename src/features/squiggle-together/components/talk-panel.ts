import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { PadAction } from "../../../components/game-kit/pad-kit.ts"
import { AppConfig } from "../../../config.ts"
import { promptsFor } from "../../../engine/squiggle-together.ts"
import type { TalkPrompt } from "../../../engine/squiggle-together.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, SquiggleTogetherMessage } from "../squiggle-together-message.ts"
import type { H, SquiggleTogetherModel } from "../squiggle-together-message.ts"
import { SmallSpeaker } from "./speak-buttons.ts"

const config = AppConfig.squiggleTogether

const promptIcons: Record<TalkPrompt, IconName> = {
  what: "question",
  doing: "play",
  story: "book",
  name: "pen",
  where: "home",
  feel: "heart"
}

const PromptButton = (h: H, prompt: TalkPrompt, asked: boolean, text: Text, compact: boolean) =>
  h.button
    .key(prompt)
    .class(
      ui.press,
      "flex items-center gap-3 min-h-14 px-3 py-2 border-3 border-ink rounded-3xl shadow-hard-3 text-left font-display text-[1.1rem] leading-tight",
      asked ? "bg-sun" : "bg-card",
      compact && "flex-1 justify-center px-1 tall:min-h-13"
    )
    .attrs({
      type: "button",
      "aria-pressed": String(asked),
      "aria-label": text.strings.games[Game].prompts[prompt],
      title: text.strings.games[Game].prompts[prompt]
    })
    .on("click", SquiggleTogetherMessage.ClickedPrompt({ prompt }))
    .children(
      h.span
        .class("grid place-items-center flex-none size-10 rounded-full border-2 border-ink bg-butter")
        .children(Icon(h, promptIcons[prompt], "size-6")),
      h.span.class(compact ? "sr-only" : "").children(text.strings.games[Game].prompts[prompt])
    )

const CaptionField = (h: H, model: SquiggleTogetherModel, text: Text) =>
  h.label.class("flex flex-col gap-1.5").children(
    h.span
      .class("text-muted font-display text-[0.78rem] tracking-[0.08em] uppercase")
      .children(text.strings.games[Game].caption),
    h.input
      .class(
        "w-full min-h-12 px-3 border-3 border-ink rounded-2xl bg-white text-[1.05rem] text-ink placeholder:text-muted"
      )
      .attrs({
        type: "text",
        maxlength: String(config.captionLimit),
        placeholder: text.strings.games[Game].captionPlaceholder,
        enterkeyhint: "done",
        autocomplete: "off"
      })
      .value(model.caption)
      .on("input", ({ value }) => SquiggleTogetherMessage.UpdatedCaption({ value }))
  )

export const TalkPanel = (h: H, model: SquiggleTogetherModel, text: Text, voice: boolean) => {
  const prompts = promptsFor(model.round, config.prompts)
  return h.div.class("flex flex-col gap-2.5 tall:gap-2").children(
    h.h2
      .class("m-0 flex items-center gap-2 font-display text-[1.35rem] leading-tight tall:hidden")
      .children(Icon(h, "talk", "size-6"), text.strings.games[Game].talkTitle),
    h.div.class("flex flex-col gap-2 tall:hidden").children(
      prompts.map((prompt) =>
        h.div
          .key(prompt)
          .class("flex items-center gap-2")
          .children(
            PromptButton(h, prompt, model.asked === prompt, text, false).class("flex-1"),
            voice &&
              SmallSpeaker(h, text.strings.games[Game].speak, SquiggleTogetherMessage.ClickedSpeakPrompt({ prompt }))
          )
      )
    ),
    h.div
      .class("hidden gap-2 tall:flex")
      .children(prompts.map((prompt) => PromptButton(h, prompt, model.asked === prompt, text, true))),
    CaptionField(h, model, text),
    PadAction(h, {
      icon: "gallery",
      label: text.strings.games[Game].keep,
      message: SquiggleTogetherMessage.ClickedKeep(),
      tone: "done",
      wide: true
    })
  )
}
