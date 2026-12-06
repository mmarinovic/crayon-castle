import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { TipChip } from "../../../components/game-kit/learn-kit.ts"
import { PanelLayout } from "../../../components/game-kit/panel-layout.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import {
  complementOf,
  FriendRounds,
  isFinished,
  nextTarget,
  targetsOf,
  wheelFull
} from "../../../engine/color-wheel.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ColorWheelMessage } from "../color-wheel-message.ts"
import type { ColorWheelModel } from "../color-wheel-message.ts"
import { HubIcon, WheelBoard } from "./wheel-board.ts"
import { Bowl, FriendHub, nameOf } from "./wheel-hub.ts"
import { Side } from "./wheel-side.ts"

export const Playing = (h: Html.H<ColorWheelMessage>, model: ColorWheelModel, text: Text, preferences: Preferences) => {
  const strings = text.strings.games["color-wheel"]
  const level = model.level ?? "primaries"
  const finished = isFinished(model)
  const asked = FriendRounds[model.friendRound]
  const link =
    level === "friends" && model.friendFound && asked !== undefined ? ([asked, complementOf(asked)] as const) : null
  const targets = level === "friends" ? [] : targetsOf(level)
  const progress = `${targets.filter((id) => model.placed.includes(id)).length}/${targets.length}`
  return PanelLayout(h, {
    aspect: 1,
    onDrop: ({ item, target }) => ColorWheelMessage.DroppedPaint({ item, target }),
    header: [
      GameHeader(h, {
        text,
        title: text.strings.apps["color-wheel"].name,
        speak: { text: text.strings.games["color-wheel"].intro, preferences }
      }),
      TipChip(h, finished && wheelFull(model) ? strings.tapWedge : strings.tips[level], finished ? "sparkle" : "bulb")
    ],
    stage: [
      WheelBoard(h, {
        state: {
          placed: model.placed,
          targets,
          fresh: model.fresh,
          hint: model.hint ? nextTarget(model) : null,
          wrong: model.wrong,
          wiggles: model.wiggles,
          sparkles: model.sparkles,
          sparkleKey: model.sparkleKey,
          link,
          asked: level === "friends" && !finished ? (asked ?? null) : null,
          tappable: finished || level === "friends"
        },
        spins: model.spins,
        label: strings.wheel,
        slotLabel: (id) =>
          model.placed.includes(id) ? nameOf(text, id) : fill(strings.slot, { color: nameOf(text, id) }),
        onTap: (id) => ColorWheelMessage.TappedSlot({ id }),
        hub: [
          level === "secondaries" && !finished
            ? Bowl(h, model, text)
            : level === "friends" && !finished
              ? FriendHub(h, model)
              : HubIcon(h, finished, progress)
        ]
      })
    ],
    side: Side(h, model, text)
  })
}
