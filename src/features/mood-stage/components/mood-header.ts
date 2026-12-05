import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { AgeChip } from "../../../components/game-kit/age-chip.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { MoodStageMessage } from "../mood-stage-message.ts"
import type { MoodStageModel } from "../mood-stage-message.ts"

export const MoodHeader = (
  h: Html.H<MoodStageMessage>,
  model: MoodStageModel,
  band: AgeBand,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games["mood-stage"]
  return h.div.class("flex items-center gap-2 w-full").children(
    h.div.class("flex-1 min-w-0 [&_h1]:truncate [&_header]:flex-nowrap").children(
      GameHeader(h, {
        text,
        title: text.strings.apps["mood-stage"].name,
        speak: { text: strings.intro, preferences }
      })
    ),
    AgeChip(h, {
      variant: "menu",
      look: "grid",
      band,
      open: model.ageOpen,
      label: strings.age,
      groupLabel: strings.age,
      bandLabel: (age) => fill(strings.ages, { band: age }),
      help: strings.ageHelp,
      toggle: MoodStageMessage.ToggledAge(),
      pick: (picked) => MoodStageMessage.PickedAge({ band: picked })
    })
  )
}
