import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AgeChip } from "../../../components/game-kit/age-chip.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { pickFrame } from "../../../components/game-kit/rail-layout.ts"
import { AppConfig } from "../../../config.ts"
import { Stories } from "../../../constants/story-strips.ts"
import type { StoryArt } from "../../../constants/story-strips.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, StoryStripsMessage } from "../story-strips-message.ts"
import type { StoryStripsModel } from "../story-strips-message.ts"
import { Header, SpeakerButton } from "./story-header.ts"
import { StoryScene } from "./story-scene.ts"
import { storyName } from "./story-text.ts"

type H = Html.H<StoryStripsMessage>

const MaxLevel = AppConfig.storyStrips.levels.length

const TipLine = (h: H, tip: string) =>
  h.p
    .class("m-0 flex items-start gap-2 px-3 py-2 border-2 border-ink rounded-2xl bg-butter text-[0.9rem] leading-snug")
    .children(Icon(h, "players", "flex-none size-5 mt-0.5"), h.span.children(tip))

const StoryCard = (h: H, story: StoryArt, text: Text) =>
  h.button
    .key(story.id)
    .class(ui.card, "bg-card")
    .attrs({ type: "button", "aria-label": storyName(text, story.id) })
    .on("click", StoryStripsMessage.PickedStory({ id: story.id }))
    .children(
      h.div
        .class("grid gap-1 p-1 border-3 border-ink rounded-2xl bg-snow")
        .style({ gridTemplateColumns: `repeat(${story.panels.length}, minmax(0, 1fr))` })
        .children(
          story.panels.map((panel, index) =>
            h.div
              .key(`p${index}`)
              .class("aspect-square overflow-hidden rounded-lg border-2 border-ink bg-white")
              .children(StoryScene(h, panel))
          )
        ),
      h.span.class(ui.cardName).children(storyName(text, story.id)),
      h.span
        .class("self-start mx-1 px-2.5 py-0.5 border-2 border-ink rounded-full bg-butter text-[0.85rem]")
        .children(plural(text, text.strings.games[Game].panels, story.panels.length))
    )

export const PickScreen = (h: H, model: StoryStripsModel, band: AgeBand, level: number, text: Text, voice: boolean) => {
  const strings = text.strings.games[Game]
  return h.main.class(pickFrame).children(
    Header(h, text, [
      AgeChip(h, {
        variant: "cycle",
        look: "label",
        band,
        label: strings.ageLabel,
        short: strings.age,
        pick: (picked) => StoryStripsMessage.PickedAge({ band: picked })
      }),
      voice && SpeakerButton(h, strings.speak, StoryStripsMessage.ClickedSpeak())
    ]),
    h.button
      .class(
        ui.press,
        "flex items-center gap-4 p-4 border-4 border-ink rounded-5xl bg-sun shadow-hard-6 text-left narrow:p-3 narrow:gap-3"
      )
      .attrs({ type: "button", "aria-label": `${strings.play}. ${strings.intro}` })
      .on("click", StoryStripsMessage.ClickedPlay())
      .children(
        h.span
          .class(
            "grid place-items-center flex-none size-24 border-4 border-ink rounded-full bg-card shadow-hard-3 motion-safe:animate-[bounce_1.6s_ease-in-out_infinite] narrow:size-18"
          )
          .children(Icon(h, "play", "size-12 translate-x-1 narrow:size-9")),
        h.span
          .class("flex flex-col gap-1.5 min-w-0")
          .children(
            h.span.class("font-display text-[2rem] leading-none narrow:text-[1.6rem]").children(strings.play),
            h.span.class("text-[1.05rem] leading-snug narrow:text-[0.95rem]").children(strings.intro),
            h.span
              .class("flex items-center gap-2")
              .children(
                LevelMeter(h, { look: "pips", level, max: MaxLevel, label: fill(strings.level, { level }) }),
                h.span.class("text-[0.85rem] text-muted").children(fill(strings.level, { level }))
              )
          )
      ),
    TipLine(h, strings.tip),
    h.h2.class("m-0 font-display text-[1.4rem]").children(strings.pickTitle),
    h.div
      .class("grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4 narrow:grid-cols-1 narrow:gap-3")
      .children(Stories.map((story) => StoryCard(h, story, text))),
    model.notice !== null && h.p.class("m-0 text-muted").attr("role", "status").children(model.notice)
  )
}
