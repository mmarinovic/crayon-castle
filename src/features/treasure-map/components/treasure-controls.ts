import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { AgeChip } from "../../../components/game-kit/age-chip.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import { PlayRail, RailButton, RailDivider } from "../../../components/game-kit/rail-layout.ts"
import { SoundRailButton } from "../../../components/game-kit/sound-toggle.ts"
import { AppConfig } from "../../../config.ts"
import type { Text } from "../../../i18n/text.ts"
import { TreasureMapMessage } from "../treasure-map-message.ts"
import type { TreasureMapModel } from "../treasure-map-message.ts"

const config = AppConfig.treasureMap

export const TreasureRail = (h: Html.H<TreasureMapMessage>, model: TreasureMapModel, text: Text, sound: boolean) => {
  const strings = text.strings.games["treasure-map"]
  const playing = model.phase === "playing"
  const hideMode = model.mode === "hide"
  return PlayRail(h).children(
    RailButton(h, {
      icon: "bulb",
      label: strings.hint,
      message: TreasureMapMessage.ClickedHint(),
      disabled: !playing || hideMode || model.solved || model.hints >= config.maxHints,
      glow: playing && !hideMode && !model.solved && model.mistakes >= config.hintAfter && model.hints < config.maxHints
    }),
    RailButton(h, {
      icon: hideMode ? "map" : "players",
      label: hideMode ? strings.findGame : strings.hideShort,
      message: hideMode ? TreasureMapMessage.ClickedPlay() : TreasureMapMessage.ClickedHideMode(),
      pressed: hideMode
    }),
    RailButton(h, {
      icon: "shuffle",
      label: strings.newMap,
      message: TreasureMapMessage.ClickedNewMap(),
      disabled: !playing || model.solved
    }),
    RailDivider(h),
    SoundRailButton(h, { sound, text, toggled: TreasureMapMessage.ToggledSound })
  )
}

export const TreasureHeader = (h: Html.H<TreasureMapMessage>, band: AgeBand, text: Text) => {
  const strings = text.strings.games["treasure-map"]
  return h.div.class("[grid-area:head] flex items-center gap-3 min-w-0").children(
    h.div.class("flex-1 min-w-0").children(
      GameHeader(h, {
        text,
        title: text.strings.apps["treasure-map"].name
      })
    ),
    AgeChip(h, {
      variant: "cycle",
      look: "label",
      band,
      label: strings.ageLabel,
      short: strings.age,
      pick: (picked) => TreasureMapMessage.PickedAge({ band: picked })
    })
  )
}
