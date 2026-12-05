import type { Html } from "@effect/ui/html"
import type { Preferences } from "../domain/preferences.ts"
import type { Text } from "../i18n/text.ts"
import { HowToPlayButton } from "./how-to-play.ts"
import { SpeakButton } from "./speak-button.ts"

interface GameSpeech {
  readonly text: string
  readonly preferences: Preferences
}

export interface GameHeaderOptions {
  readonly text: Text
  readonly title: string
  readonly speak?: GameSpeech
}

export const GameHeader = <M>(h: Html.H<M>, options: GameHeaderOptions) =>
  h.header
    .class("flex flex-wrap items-center gap-3 tall:gap-2")
    .children(
      h.h1
        .class(
          "m-0 mr-auto font-display text-[clamp(1.6rem,4vw,2.3rem)] tall:text-[clamp(1.25rem,5vw,1.6rem)] tall:leading-tight"
        )
        .children(options.title),
      HowToPlayButton(h, options.text.strings.ui.howToPlay),
      options.speak !== undefined && SpeakButton(h, options.speak)
    )
