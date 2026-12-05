import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../../components/game-kit/rail-layout.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { button, ui } from "../../../styles/ui.ts"
import { Game, StoryStripsMessage } from "../story-strips-message.ts"
import type { Round, StoryStripsModel } from "../story-strips-message.ts"
import { Header, SpeakerButton } from "./story-header.ts"
import { StoryScene } from "./story-scene.ts"
import { tellCaption } from "./story-text.ts"

type H = Html.H<StoryStripsMessage>

const TellPanel = (h: H, model: StoryStripsModel, round: Round) => {
  const scene = model.tell === round.blank ? undefined : round.story.panels[model.tell]
  return h.div
    .key(`tell-${model.tell}`)
    .class(
      "relative aspect-square w-[min(100cqw,100cqh-150px)] overflow-hidden border-4 border-ink rounded-5xl bg-white shadow-hard-6 motion-safe:animate-swirl compact:w-[min(100cqw,100cqh-140px)]"
    )
    .children(
      scene !== undefined
        ? StoryScene(h, scene)
        : model.drawing !== null && h.img.class("size-full object-cover").attrs({ src: model.drawing, alt: "" }),
      h.span
        .class(
          "absolute top-2 left-2 grid place-items-center size-10 rounded-full border-3 border-ink bg-sun font-display text-[1.2rem]"
        )
        .children(String(model.tell + 1))
    )
}

export const TellScreen = (h: H, model: StoryStripsModel, round: Round, text: Text, voice: boolean) => {
  const strings = text.strings.games[Game]
  const last = model.tell >= round.slots - 1
  return RailLayout(h).children(
    h.div.class("[grid-area:head] min-w-0").children(Header(h, text, null)),
    h.div.class(stageArea).children(
      h.div
        .class("absolute inset-0 flex flex-col items-center justify-center gap-3 @container-size compact:gap-2")
        .children(
          TellPanel(h, model, round),
          h.div
            .class(`flex items-center gap-2 w-[min(100%,620px)] min-h-16 pl-4 pr-1.5 py-1.5 ${ui.strip}`)
            .attr("role", "status")
            .attr("aria-live", "polite")
            .children(
              h.p
                .class(
                  "m-0 flex-1 font-display text-[1.25rem] leading-snug text-balance compact:text-[1.05rem]",
                  model.tellSelf && "text-muted"
                )
                .children(tellCaption(text, model, round)),
              voice && SpeakerButton(h, strings.speak, StoryStripsMessage.ClickedSpeak(), "big")
            ),
          h.div.class("flex items-center gap-3").children(
            h.button
              .class(button("plain"), "justify-center size-14 p-0 disabled:opacity-40")
              .attrs({ type: "button", "aria-label": strings.previous, title: strings.previous })
              .disabled(model.tell === 0)
              .on("click", StoryStripsMessage.ClickedTellPrevious())
              .children(Icon(h, "back")),
            h.div
              .class("flex items-center gap-1.5")
              .attrs({
                role: "img",
                "aria-label": fill(strings.picture, { number: model.tell + 1, total: round.slots })
              })
              .children(
                Array.from({ length: round.slots }, (_, index) =>
                  h.span
                    .key(`dot-${index}`)
                    .class(
                      "rounded-full border-2 border-ink transition-all duration-200 motion-reduce:transition-none",
                      index === model.tell ? "size-4 bg-sun" : index < model.tell ? "size-3 bg-mint" : "size-3 bg-card"
                    )
                )
              ),
            last
              ? h.button
                  .class(
                    button("done", "gap-2"),
                    "min-h-14 px-5 font-display text-[1.15rem] motion-safe:animate-bounce"
                  )
                  .attrs({ type: "button" })
                  .on("click", StoryStripsMessage.ClickedTheEnd())
                  .children(Icon(h, "sparkle"), strings.finish)
              : h.button
                  .class(button("primary"), "justify-center size-14 p-0")
                  .attrs({ type: "button", "aria-label": strings.next, title: strings.next })
                  .on("click", StoryStripsMessage.ClickedTellNext())
                  .children(Icon(h, "back", `${ui.icon} rotate-180`))
          )
        )
    ),
    PlayRail(h).children(
      RailButton(h, {
        icon: "book",
        label: strings.readToMe,
        message: StoryStripsMessage.ToggledTellSelf({ tellSelf: false }),
        pressed: !model.tellSelf
      }),
      RailButton(h, {
        icon: "talk",
        label: strings.iTellIt,
        message: StoryStripsMessage.ToggledTellSelf({ tellSelf: true }),
        pressed: model.tellSelf
      }),
      RailDivider(h),
      RailButton(h, { icon: "gallery", label: strings.pickTitle, message: StoryStripsMessage.ClickedStories() })
    )
  )
}
