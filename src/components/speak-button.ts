import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { LanguageCode } from "../domain/language.ts"
import type { Preferences } from "../domain/preferences.ts"
import { textFor } from "../i18n/text.ts"
import { SpeakWords } from "../commands/speak-words.ts"
import { HasVoice } from "../queries/has-voice.ts"
import { Icon } from "./icon.ts"

const SpeakerMessage = UiSchema.TaggedEnum({
  ClickedSpeak: {}
})

const SpeakerProps = Schema.Struct({
  words: Schema.String,
  language: LanguageCode,
  enabled: Schema.Boolean,
  label: Schema.String
})

const Speaker = Html.component({
  name: "Speaker",
  props: SpeakerProps,
  model: Schema.Struct({}),
  message: SpeakerMessage,
  queries: {
    voice: {
      query: HasVoice,
      args: ({ props }) => (props.enabled ? { language: props.language } : undefined)
    }
  }
}).make({
  init: () => ({}),
  update: {
    ClickedSpeak: ($) =>
      $.props.enabled && $.props.words.length > 0
        ? $.run(SpeakWords.make({ words: $.props.words, language: $.props.language }))
        : $.model
  },
  view: (h) =>
    h.span.class("contents").children(
      h.props.enabled && AsyncResult.getOrElse(h.queries.voice, () => false)
        ? h.button
            .class(
              "grid place-items-center flex-none size-10 border-3 border-ink rounded-full bg-card shadow-hard-2 active:translate-0.5 active:shadow-none print:hidden compact:size-9"
            )
            .attrs({ type: "button", "aria-label": h.props.label, title: h.props.label })
            .on("click", SpeakerMessage.ClickedSpeak())
            .children(Icon(h, "speak", "size-5"))
        : null
    )
})

export interface SpeakButtonOptions {
  readonly text: string
  readonly preferences: Preferences
  readonly key?: string
}

export const SpeakButton = <M>(h: Html.H<M>, options: SpeakButtonOptions) => {
  const props = {
    words: options.text,
    language: options.preferences.language,
    enabled: options.preferences.voice,
    label: textFor(options.preferences.language).strings.ui.speak
  }
  return options.key === undefined ? Speaker(h, { props }) : Speaker(h, { key: options.key, props })
}
