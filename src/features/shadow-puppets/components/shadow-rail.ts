import type { Html } from "@effect/ui/html"
import { PlayRail, RailButton, RailDivider } from "../../../components/game-kit/rail-layout.ts"
import { SoundRailButton } from "../../../components/game-kit/sound-toggle.ts"
import type { Text } from "../../../i18n/text.ts"
import { Game, ShadowPuppetsMessage } from "../shadow-puppets-message.ts"
import type { ShadowPuppetsModel } from "../shadow-puppets-message.ts"
import { puppetName } from "./shadow-words.ts"

interface RailOptions {
  readonly dragTask: boolean
  readonly sound: boolean
  readonly text: Text
}

export const ShadowRail = (
  h: Html.H<ShadowPuppetsMessage>,
  model: ShadowPuppetsModel,
  { dragTask, sound, text }: RailOptions
) => {
  const strings = text.strings.games[Game]
  const playing = model.phase === "playing"
  const show = model.phase === "show"
  return PlayRail(h).children(
    show
      ? [
          RailButton(h, {
            icon: "person",
            label: puppetName(text, model.puppet),
            message: ShadowPuppetsMessage.ClickedPuppet()
          }),
          RailButton(h, { icon: "lantern", label: strings.play, message: ShadowPuppetsMessage.ClickedPlay() })
        ]
      : [
          RailButton(h, {
            icon: "bulb",
            label: strings.hint,
            message: ShadowPuppetsMessage.ClickedHint(),
            disabled: !playing || !dragTask || model.solved || model.hinted,
            glow: playing && dragTask && model.slow && !model.hinted && !model.solved
          }),
          RailButton(h, {
            icon: "shuffle",
            label: strings.skip,
            message: ShadowPuppetsMessage.ClickedSkip(),
            disabled: !playing || model.solved
          }),
          RailButton(h, { icon: "sparkle", label: strings.show, message: ShadowPuppetsMessage.ClickedShow() })
        ],
    RailDivider(h),
    SoundRailButton(h, { sound, text, toggled: ShadowPuppetsMessage.ToggledSound })
  )
}
