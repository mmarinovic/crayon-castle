import type { Html } from "@effect/ui/html"
import { LevelCard, LevelGrid, pickerFrame, TipChip } from "../../../components/game-kit/learn-kit.ts"
import { AppConfig } from "../../../config.ts"
import { SceneIds, SceneStarts } from "../../../constants/mood-stage.ts"
import type { SceneId } from "../../../constants/mood-stage.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import type { Text } from "../../../i18n/text.ts"
import { MoodStageMessage } from "../mood-stage-message.ts"
import type { MoodStageModel } from "../mood-stage-message.ts"
import { MoodHeader } from "./mood-header.ts"
import { StageView } from "./stage-art.ts"

const SceneTones: Readonly<Record<SceneId, string>> = {
  harbor: "bg-baby",
  mountain: "bg-leaf",
  rooftops: "bg-butter",
  deepSea: "bg-lilac"
}

export const ScenePicker = (
  h: Html.H<MoodStageMessage>,
  model: MoodStageModel,
  band: AgeBand,
  text: Text,
  preferences: Preferences
) => {
  const s = text.strings.games["mood-stage"]
  return h.main.class(pickerFrame).children(
    MoodHeader(h, model, band, text, preferences),
    h.div.class("-mt-1").children(TipChip(h, s.intro, "sparkle")),
    LevelGrid(h, {
      label: s.pickScene,
      columns: 4,
      children: SceneIds.map((scene, index) =>
        LevelCard(h, {
          key: scene,
          number: index + 1,
          title: s.scenes[scene],
          tip: s.intro,
          done: false,
          doneLabel: s.scenes[scene],
          tone: SceneTones[scene],
          message: MoodStageMessage.PickedScene({ scene }),
          art: [
            StageView(h, {
              look: { scene, colors: SceneStarts[scene], time: AppConfig.moodStage.sceneTimes[scene], depth: false },
              id: `card-${scene}`,
              label: s.scenes[scene]
            })
          ]
        })
      )
    })
  )
}
