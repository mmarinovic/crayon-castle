import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { TrackPanelDrag } from "../../../board/gestures/panel-drag.ts"
import { Icon } from "../../../components/icon.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../../components/game-kit/rail-layout.ts"
import { AppConfig } from "../../../config.ts"
import { helpSlot } from "../../../engine/story-strips.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, StoryStripsMessage } from "../story-strips-message.ts"
import type { Round, StoryStripsModel } from "../story-strips-message.ts"
import { Header, SpeakerButton } from "./story-header.ts"
import { StoryScene } from "./story-scene.ts"
import { captionOf } from "./story-text.ts"

type H = Html.H<StoryStripsMessage>

const config = AppConfig.storyStrips

const cardSize = "w-(--card-wide) tall:w-(--card-tall)"

const Slot = (h: H, model: StoryStripsModel, round: Round, slot: number, text: Text, glow: boolean) => {
  const strings = text.strings.games[Game]
  const panel = model.placed[slot] ?? null
  const blank = slot === round.blank
  const scene = panel === null ? undefined : round.story.panels[panel]
  return h.button
    .key(`slot-${slot}`)
    .class(
      cardSize,
      "relative aspect-square flex-none p-0 overflow-hidden rounded-2xl transition-transform duration-200 motion-reduce:transition-none compact:rounded-xl",
      scene !== undefined
        ? "border-3 border-ink bg-white shadow-hard-3 motion-safe:animate-swirl"
        : blank
          ? "border-3 border-dashed border-grape bg-cream"
          : "border-3 border-dashed border-muted bg-white",
      glow && "outline-4 outline-offset-2 outline-sun bg-butter",
      model.selected !== null && scene === undefined && !blank && "bg-butter"
    )
    .attrs({
      type: "button",
      "data-slot": String(slot),
      "aria-label": blank
        ? fill(strings.blankSlot, { number: slot + 1 })
        : `${fill(strings.slot, { number: slot + 1 })}${panel === null ? "" : `: ${captionOf(text, model.storyId, panel)}`}`
    })
    .on("click", StoryStripsMessage.ClickedSlot({ slot }))
    .children(
      scene !== undefined && StoryScene(h, scene),
      blank &&
        h.span.class("absolute inset-0 grid place-items-center text-grape").children(Icon(h, "pen", "size-[40%]")),
      h.span
        .class(
          "absolute top-1 left-1 grid place-items-center size-7 rounded-full border-2 border-ink bg-sun font-display text-[0.95rem] leading-none compact:size-6 compact:text-[0.8rem]"
        )
        .children(String(slot + 1))
    )
}

const TrayCard = (h: H, model: StoryStripsModel, round: Round, panel: number, text: Text, glow: boolean) => {
  const scene = round.story.panels[panel] ?? []
  const selected = model.selected === panel
  const wrong = model.wrong === panel
  return h.button
    .key(`card-${model.round}-${panel}`)
    .class(
      cardSize,
      "relative aspect-square flex-none p-0 overflow-hidden border-3 border-ink rounded-2xl bg-white shadow-hard-3 touch-none select-none cursor-grab transition-transform duration-200 motion-reduce:transition-none compact:rounded-xl",
      selected && "-translate-y-2 outline-4 outline-offset-2 outline-sky",
      wrong && "outline-4 outline-offset-2 outline-pink motion-safe:animate-pulse",
      glow && !selected && "outline-4 outline-offset-2 outline-sun motion-safe:animate-bounce"
    )
    .attrs({
      type: "button",
      "data-card": String(panel),
      "aria-pressed": String(selected),
      "aria-label": captionOf(text, model.storyId, panel)
    })
    .on("click", StoryStripsMessage.ClickedCard({ panel }))
    .children(StoryScene(h, scene))
}

const OrderBoard = (h: H, model: StoryStripsModel, round: Round, text: Text, voice: boolean) => {
  const strings = text.strings.games[Game]
  const cols = round.slots
  const rowsTall = Math.ceil(round.slots / 3) + Math.max(1, Math.ceil(model.tray.length / 3))
  const help = helpSlot(model.placed, round.blank, model.hinted || model.roundLevel <= config.guidedLevels)
  const helpCard = model.hinted && help !== null ? help : null
  return h.div
    .class(
      "absolute inset-0 flex flex-col items-center justify-center gap-4 select-none @container-size compact:gap-2.5"
    )
    .style({
      "--card-wide": `min(calc((100cqw - ${(cols - 1) * 14 + 44}px) / ${cols}), calc((100cqh - 150px) / 2.1))`,
      "--card-tall": `min(calc((100cqw - 54px) / 3), calc((100cqh - ${96 + rowsTall * 12}px) / ${rowsTall}))`
    })
    .onMount(
      TrackPanelDrag({ round: String(model.round) }).pipe(
        Mount.map(({ panel, slot }) => StoryStripsMessage.DroppedPanel({ panel, slot }))
      )
    )
    .children(
      h.div
        .class(
          `flex flex-wrap justify-center gap-3.5 p-3 ${ui.panel} tall:gap-2.5 tall:p-2 tall:max-w-[calc(var(--card-tall)*3+54px)]`
        )
        .attrs({ role: "group", "aria-label": strings.strip })
        .children(Array.from({ length: round.slots }, (_, slot) => Slot(h, model, round, slot, text, slot === help))),
      h.div
        .class(
          "flex items-center gap-2 pl-4 pr-1 py-1 min-h-14 border-3 border-ink rounded-full bg-sun shadow-hard-3 font-display text-[1.2rem] compact:text-[1rem] compact:pl-3"
        )
        .attr("role", "status")
        .children(
          Icon(h, "question", "flex-none size-6"),
          h.span
            .class(voice ? "" : "pr-3")
            .children(model.placed.some((panel) => panel !== null) ? strings.drawNext : strings.orderHint),
          voice && SpeakerButton(h, strings.speak, StoryStripsMessage.ClickedSpeak())
        ),
      h.div
        .class(
          "flex flex-wrap justify-center gap-3.5 min-h-(--card-wide) tall:gap-2.5 tall:min-h-(--card-tall) tall:max-w-[calc(var(--card-tall)*3+54px)]"
        )
        .attrs({ role: "group", "aria-label": strings.tray })
        .children(model.tray.map((panel) => TrayCard(h, model, round, panel, text, panel === helpCard)))
    )
}

export const OrderScreen = (h: H, model: StoryStripsModel, round: Round, text: Text, voice: boolean) => {
  const strings = text.strings.games[Game]
  return RailLayout(h).children(
    h.div.class("[grid-area:head] min-w-0").children(Header(h, text, null)),
    h.div.class(stageArea).children(OrderBoard(h, model, round, text, voice)),
    PlayRail(h).children(
      RailButton(h, {
        icon: "bulb",
        label: strings.hint,
        message: StoryStripsMessage.ClickedHint(),
        disabled: model.tray.length === 0,
        glow: model.misses >= config.hintAfterMisses && !model.hinted
      }),
      voice && RailButton(h, { icon: "soundOn", label: strings.speak, message: StoryStripsMessage.ClickedSpeak() }),
      RailDivider(h),
      RailButton(h, { icon: "book", label: strings.pickTitle, message: StoryStripsMessage.ClickedStories() })
    )
  )
}
