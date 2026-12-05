import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import type { IconName } from "../../../components/icon.ts"
import { CraftFrames, ShadeColors, TrickArtColors, TwinFrames } from "../../../constants/sneaky-shades.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { CoolLamp, underLight, WarmLamp } from "../../../engine/sneaky-shades.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { LevelCard, LevelGrid, pickerFrame, TipChip } from "../../../components/game-kit/learn-kit.ts"
import { AgeChip } from "../../../components/game-kit/age-chip.ts"
import { SneakyShadesMessage } from "../sneaky-shades-message.ts"
import type { SneakyShadesModel, Trick } from "../sneaky-shades-message.ts"

type H = Html.H<SneakyShadesMessage>

const Game = "sneaky-shades" as const

const strings = (text: Text) => text.strings.games[Game]

export const TrickIcons: Readonly<Record<Trick, IconName>> = {
  mix: "shuffle",
  spot: "eye",
  vanish: "contrast",
  twins: "cards",
  lamp: "bulb",
  craft: "sparkle"
}

const TrickTones: Readonly<Record<Trick, string>> = {
  mix: "bg-sun",
  spot: "bg-baby",
  vanish: "bg-leaf",
  twins: "bg-blush",
  lamp: "bg-butter",
  craft: "bg-lilac"
}

const Swatch = (h: H, color: string, extra = "") =>
  h.span.class("block aspect-square rounded-[24%] border-3 border-ink", extra).style({ background: color })

const TrickArt = (h: H, trick: Trick) => {
  switch (trick) {
    case "mix":
      return h.span
        .class("grid grid-cols-2 gap-2 w-[64%]")
        .children(TrickArtColors.mix.map((color, index) => Swatch(h, color).key(String(index))))
    case "spot":
      return h.span
        .class("grid grid-cols-3 gap-1.5 w-[70%]")
        .children(
          Array.from({ length: 9 }, (_, index) =>
            Swatch(h, index === 5 ? TrickArtColors.spotOdd : TrickArtColors.spot).key(String(index))
          )
        )
    case "vanish":
      return h.span
        .class("grid place-items-center w-full h-full")
        .style({ background: TrickArtColors.vanish })
        .children(
          h.svg
            .class("w-[50%]")
            .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
            .children(
              h.path.attrs({
                d: "M50 6 L62 36 L94 38 L69 58 L78 90 L50 72 L22 90 L31 58 L6 38 L38 36Z",
                fill: TrickArtColors.vanishShape
              })
            )
        )
    case "twins":
      return h.span.class("flex gap-1.5 w-[86%]").children(
        ([0, 1] as const).map((index) =>
          h.span
            .key(String(index))
            .class("flex-1 grid place-items-center aspect-square rounded-xl border-3 border-ink")
            .style({ background: TwinFrames[0]?.[index] ?? ShadeColors.frame })
            .children(h.span.class("block w-[38%] aspect-square rounded-md").style({ background: TrickArtColors.gray }))
        )
      )
    case "lamp":
      return h.span.class("grid grid-cols-2 w-full h-full").children(
        h.span
          .class("grid place-items-center")
          .style({ background: underLight(ShadeColors.tray, WarmLamp) })
          .children(Swatch(h, underLight(TrickArtColors.paint, WarmLamp), "w-[50%]")),
        h.span
          .class("grid place-items-center")
          .style({ background: underLight(ShadeColors.tray, CoolLamp) })
          .children(Swatch(h, underLight(TrickArtColors.paint, CoolLamp), "w-[50%]"))
      )
    case "craft":
      return h.span.class("flex gap-1.5 w-[86%]").children(
        [CraftFrames[0] ?? ShadeColors.hand, CraftFrames[5] ?? ShadeColors.ink].map((frame, index) =>
          h.span
            .key(String(index))
            .class("flex-1 grid place-items-center aspect-square rounded-xl border-3 border-ink")
            .style({ background: frame })
            .children(h.span.class("block w-[38%] aspect-square rounded-md").style({ background: TrickArtColors.gray }))
        )
      )
  }
}

const LevelBadge = (h: H, level: number, text: Text) =>
  h.span
    .class(
      "inline-flex items-center gap-1.5 min-h-12 px-3 compact:min-h-10 compact:px-2 border-3 border-ink rounded-full bg-card font-display text-[1.05rem] leading-none shadow-hard-2"
    )
    .attrs({ role: "img", "aria-label": fill(strings(text).level, { level }) })
    .children(
      h.span
        .class("flex items-end gap-[2px] h-5")
        .attr("aria-hidden", "true")
        .children(
          [0, 1, 2, 3].map((index) =>
            h.span
              .key(String(index))
              .class("w-1.5 rounded-sm border border-ink", index < Math.ceil(level / 3) ? "bg-grape" : "bg-snow")
              .style({ height: `${40 + index * 20}%` })
          )
        ),
      String(level)
    )

export const HeaderBar = (
  h: H,
  model: SneakyShadesModel,
  band: AgeBand,
  text: Text,
  level: number | null,
  preferences: Preferences
) =>
  h.div.class("flex items-center gap-2 w-full").children(
    h.div.class("flex-1 min-w-0 [&_h1]:truncate [&_header]:flex-nowrap").children(
      GameHeader(h, {
        text,
        title: text.strings.apps[Game].name,
        speak: { text: text.strings.games[Game].intro, preferences }
      })
    ),
    level !== null && LevelBadge(h, level, text),
    AgeChip(h, {
      variant: "menu",
      look: "grid",
      band,
      open: model.ageOpen,
      label: strings(text).age,
      groupLabel: strings(text).age,
      bandLabel: (age) => fill(strings(text).ages, { band: age }),
      help: strings(text).ageHelp,
      toggle: SneakyShadesMessage.ToggledAge(),
      pick: (picked) => SneakyShadesMessage.PickedAge({ band: picked })
    })
  )

export const Picker = (h: H, model: SneakyShadesModel, band: AgeBand, text: Text, preferences: Preferences) => {
  const s = strings(text)
  const tricks: ReadonlyArray<Trick> = ["mix", "spot", "vanish", "twins", "lamp", "craft"]
  return h.main.class(pickerFrame).children(
    HeaderBar(h, model, band, text, null, preferences),
    h.div.class("-mt-1").children(TipChip(h, s.intro, "eye")),
    LevelGrid(h, {
      label: s.pick,
      columns: 3,
      children: tricks.map((trick, index) =>
        LevelCard(h, {
          key: trick,
          number: index + 1,
          title: trick === "mix" ? s.mix : s.kinds[trick],
          tip: trick === "mix" ? s.mixTip : s.tips[trick],
          done: false,
          doneLabel: s.found,
          tone: TrickTones[trick],
          message: SneakyShadesMessage.PickedTrick({ trick }),
          art: [TrickArt(h, trick)]
        })
      )
    })
  )
}
