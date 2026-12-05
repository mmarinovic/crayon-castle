import { GameHeader } from "../../../components/game-header.ts"
import { Icon } from "../../../components/icon.ts"
import { AgeChip } from "../../../components/game-kit/age-chip.ts"
import { pickFrame } from "../../../components/game-kit/rail-layout.ts"
import { CastleSquiggleInk, PlayerTokens } from "../../../constants/squiggle-together.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import type { SquiggleMode } from "../../../engine/squiggle-together.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { Game, SquiggleTogetherMessage } from "../squiggle-together-message.ts"
import type { H, SquiggleTogetherModel } from "../squiggle-together-message.ts"
import { CastleToken, PlayerToken } from "./player-token.ts"
import { SpeakButton, TipLine } from "./speak-buttons.ts"
import { tipFor } from "./squiggle-lines.ts"

const SquiggleArt = (h: H, ink: string) =>
  h.svg
    .class("absolute inset-0 size-full")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: "M14 62 C20 30 38 26 42 50 S52 82 62 60 S70 22 86 34",
        fill: "none",
        stroke: ink,
        "stroke-width": "6",
        "stroke-linecap": "round"
      })
    )

const ModeCard = (
  h: H,
  options: { readonly mode: SquiggleMode; readonly title: string; readonly hint: string; readonly tone: string }
) =>
  h.button
    .key(options.mode)
    .class(ui.card, options.tone, "items-stretch gap-3 p-4 narrow:p-3")
    .attrs({ type: "button", "aria-label": `${options.title}. ${options.hint}` })
    .on("click", SquiggleTogetherMessage.PickedMode({ mode: options.mode }))
    .children(
      h.div
        .class(
          "relative grid place-items-center aspect-[4/3] compact:aspect-[2/1] border-3 border-ink rounded-3xl bg-white overflow-hidden"
        )
        .children(
          SquiggleArt(h, options.mode === "solo" ? CastleSquiggleInk : PlayerTokens.star.ink),
          h.div
            .class("absolute bottom-3 right-3 flex gap-2")
            .children(
              options.mode === "solo"
                ? CastleToken(h, "medium")
                : [PlayerToken(h, "star", "medium"), PlayerToken(h, "heart", "medium")]
            )
        ),
      h.span.class("font-display text-[1.6rem] leading-tight narrow:text-[1.3rem]").children(options.title),
      h.span.class("text-muted text-[1rem] leading-snug narrow:text-[0.9rem]").children(options.hint)
    )

export const PickScreen = (h: H, model: SquiggleTogetherModel, band: AgeBand, text: Text, voice: boolean) => {
  const strings = text.strings.games[Game]
  return h.main.class(pickFrame).children(
    h.div.class("flex items-center gap-3 min-w-0").children(
      h.div.class("flex-1 min-w-0").children(
        GameHeader(h, {
          text,
          title: text.strings.apps[Game].name
        })
      ),
      AgeChip(h, {
        variant: "cycle",
        look: "label",
        band,
        label: strings.ageLabel,
        short: strings.age,
        pick: (picked) => SquiggleTogetherMessage.PickedAge({ band: picked })
      }),
      voice && SpeakButton(h, strings.speak)
    ),
    h.p
      .class("m-0 inline-flex items-center gap-2 px-3 py-1.5 border-2 border-ink rounded-full bg-card text-[1rem]")
      .children(Icon(h, "squiggle", "flex-none size-5"), strings.intro),
    h.div
      .class("grid grid-cols-2 gap-5 narrow:gap-3 compact:grid-cols-1")
      .attrs({ role: "group", "aria-label": strings.modesLabel })
      .children(
        ModeCard(h, { mode: "together", title: strings.together, hint: strings.togetherHint, tone: "bg-lilac" }),
        ModeCard(h, { mode: "solo", title: strings.solo, hint: strings.soloHint, tone: "bg-butter" })
      ),
    TipLine(h, tipFor(text, band)),
    model.notice !== null && h.p.class("m-0 text-muted").attr("role", "status").children(model.notice)
  )
}
