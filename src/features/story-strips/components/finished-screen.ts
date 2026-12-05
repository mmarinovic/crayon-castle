import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { PlayRail, RailButton, RailLayout, stageArea } from "../../../components/game-kit/rail-layout.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, StoryStripsMessage } from "../story-strips-message.ts"
import type { Round, StoryStripsModel } from "../story-strips-message.ts"
import { Header, SpeakerButton } from "./story-header.ts"
import { storyName } from "./story-text.ts"

type H = Html.H<StoryStripsMessage>

export const FinishedScreen = (
  h: H,
  model: StoryStripsModel,
  round: Round,
  text: Text,
  voice: boolean,
  features: { readonly canSave: boolean; readonly canPrint: boolean }
) => {
  const strings = text.strings.games[Game]
  return RailLayout(h).children(
    h.div.class("[grid-area:head] min-w-0").children(Header(h, text, null)),
    h.div.class(stageArea, "overflow-y-auto", ui.hideScrollbar).children(
      h.div.class("flex flex-row items-center gap-5 min-h-full justify-center py-1 tall:flex-col tall:gap-3").children(
        model.image !== null &&
          h.img
            .class(
              "flex-none w-[min(44%,calc(100dvh-150px))] aspect-square tall:w-[min(100%,40dvh)] border-4 border-ink rounded-4xl bg-white shadow-hard-5 motion-safe:animate-swirl"
            )
            .attrs({ src: model.image, alt: storyName(text, model.storyId) }),
        h.div
          .class(
            "flex flex-col items-center gap-3 w-[min(560px,100%)] p-4 border-3 border-ink rounded-4xl bg-card shadow-hard-6 compact:p-3 compact:gap-2"
          )
          .attr("role", "status")
          .children(
            h.div
              .class("flex items-start gap-2")
              .children(
                h.p
                  .class("m-0 font-display text-[1.5rem] leading-tight text-center text-balance compact:text-[1.2rem]")
                  .children(plural(text, strings.finishedTitle, round.slots - 1)),
                voice && SpeakerButton(h, strings.speak, StoryStripsMessage.ClickedSpeak())
              ),
            h.p.class("m-0 text-muted text-center").children(model.notice ?? strings.finishedBody),
            model.change === "up" &&
              h.span
                .class(
                  "inline-flex items-center gap-1.5 px-3 py-1 border-3 border-ink rounded-full bg-mint font-display text-[1.1rem]"
                )
                .children(Icon(h, "steps", "size-5"), strings.levelUp),
            h.div.class("flex flex-wrap justify-center gap-2.5").children(
              BigButton(h, {
                icon: "play",
                label: strings.nextStory,
                message: StoryStripsMessage.ClickedPlay(),
                tone: "primary"
              }),
              features.canPrint &&
                model.image !== null &&
                BigButton(h, {
                  icon: "printer",
                  label: text.strings.ui.printPicture,
                  message: StoryStripsMessage.ClickedPrint()
                }),
              features.canSave &&
                model.image !== null &&
                BigButton(h, {
                  icon: "download",
                  label: text.strings.ui.savePicture,
                  message: StoryStripsMessage.ClickedSaveStrip()
                }),
              BigButton(h, {
                icon: "check",
                label: text.strings.ui.done,
                message: StoryStripsMessage.ClickedBack(),
                tone: "done"
              })
            )
          )
      )
    ),
    PlayRail(h).children(
      RailButton(h, { icon: "play", label: strings.nextStory, message: StoryStripsMessage.ClickedPlay() }),
      RailButton(h, { icon: "gallery", label: strings.pickTitle, message: StoryStripsMessage.ClickedStories() })
    )
  )
}
