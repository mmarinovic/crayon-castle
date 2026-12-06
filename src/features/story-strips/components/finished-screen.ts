import type { Html } from "@effect/ui/html"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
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
      FinishCard(h, {
        look: "showcase",
        title: plural(text, strings.finishedTitle, round.slots - 1),
        aside: [voice && SpeakerButton(h, strings.speak, StoryStripsMessage.ClickedSpeak())],
        detail: model.notice ?? strings.finishedBody,
        levelUp: model.change === "up" ? strings.levelUp : null,
        art: [
          model.image !== null &&
            h.img
              .class(
                "flex-none w-[min(44%,calc(100dvh-150px))] aspect-square tall:w-[min(100%,40dvh)] border-4 border-ink rounded-4xl bg-white shadow-hard-5 motion-safe:animate-swirl"
              )
              .attrs({ src: model.image, alt: storyName(text, model.storyId) })
        ],
        actions: [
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
        ]
      })
    ),
    PlayRail(h).children(
      RailButton(h, { icon: "play", label: strings.nextStory, message: StoryStripsMessage.ClickedPlay() }),
      RailButton(h, { icon: "gallery", label: strings.pickTitle, message: StoryStripsMessage.ClickedStories() })
    )
  )
}
