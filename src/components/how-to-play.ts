import type { Html } from "@effect/ui/html"
import type { CastleAppId } from "../domain/castle.ts"
import type { Preferences } from "../domain/preferences.ts"
import type { Text } from "../i18n/text.ts"
import { textFor } from "../i18n/text.ts"
import { button, ui } from "../styles/ui.ts"
import { Icon } from "./icon.ts"
import { SpeakButton } from "./speak-button.ts"

export const HowToPlayId = "how-to-play"

export const HowToPlayButton = <M>(h: Html.H<M>, label: string) =>
  h.button
    .class(
      "grid place-items-center flex-none size-11 border-3 border-ink rounded-full bg-sun shadow-hard-2 active:translate-0.5 active:shadow-none print:hidden compact:size-10"
    )
    .attrs({ type: "button", popovertarget: HowToPlayId, "aria-label": label, title: label })
    .children(Icon(h, "bulb", "size-6"))

const TogetherTip = <M>(h: Html.H<M>, app: CastleAppId, text: Text) => {
  const tips = text.strings.together
  const tip = Object.entries(tips).find(([id]) => id === app)?.[1]
  return tip === undefined
    ? null
    : h.section
        .class("flex items-start gap-3 p-3.5 border-3 border-dashed border-ink/60 rounded-4xl bg-card")
        .attr("aria-label", text.strings.ui.togetherTitle)
        .children(
          h.span
            .class("grid place-items-center flex-none size-11 border-3 border-ink rounded-full bg-mint")
            .children(Icon(h, "players", "size-6")),
          h.div
            .class("flex flex-col gap-1 min-w-0")
            .children(
              h.h3
                .class("m-0 flex flex-wrap items-baseline gap-x-2 font-display text-[1.1rem] leading-tight")
                .children(
                  text.strings.ui.togetherTitle,
                  h.span
                    .class("font-body text-muted text-[0.8rem] tracking-[0.06em] uppercase")
                    .children(text.strings.ui.togetherFor)
                ),
              h.ul
                .class("m-0 pl-4 flex flex-col gap-0.5 text-[0.98rem] leading-snug list-disc")
                .children(h.li.children(tip.ask), h.li.children(tip.talk))
            )
        )
}

const stepNumber =
  "grid place-items-center flex-none size-10 border-3 border-ink rounded-full bg-sun font-display text-[1.2rem]"

export const HowToPlay = <M>(h: Html.H<M>, app: CastleAppId, preferences: Preferences) => {
  const text = textFor(preferences.language)
  const guide = Object.entries(text.strings.howToPlay).find(([id]) => id === app)?.[1]
  if (guide === undefined) {
    return null
  }
  const steps = [guide.step1, guide.step2, guide.step3]
  return h.div
    .key(`how-to-play-${app}`)
    .attrs({ id: HowToPlayId, popover: "auto", role: "dialog", "aria-labelledby": `${HowToPlayId}-title` })
    .class(
      "m-auto w-[min(460px,calc(100%-32px))] max-h-[calc(100dvh-32px)] overflow-auto p-5 border-3 border-ink rounded-5xl bg-card shadow-hard-8 text-ink backdrop:bg-ink/45 print:hidden",
      ui.fullOnPhone
    )
    .children(
      h.div.class("flex flex-col gap-4").children(
        h.div.class("flex items-center gap-3").children(
          h.span
            .class("grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-sun")
            .children(Icon(h, "bulb", "size-7")),
          h.div
            .class("flex flex-col mr-auto min-w-0")
            .children(
              h.span
                .class("text-muted font-display text-[0.85rem] tracking-[0.08em] uppercase")
                .children(text.strings.ui.howToPlay),
              h.h2
                .attr("id", `${HowToPlayId}-title`)
                .class(ui.dialogTitle, "leading-tight")
                .children(text.strings.apps[app].name)
            ),
          SpeakButton(h, {
            key: `how-to-play-speak-${app}`,
            text: [guide.goal, ...steps].join(" "),
            preferences
          }),
          h.button
            .class("grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card")
            .attrs({
              type: "button",
              popovertarget: HowToPlayId,
              popovertargetaction: "hide",
              "aria-label": text.strings.ui.close
            })
            .children(Icon(h, "close"))
        ),
        h.p.class("m-0 text-[1.1rem] leading-snug").children(guide.goal),
        h.ol.class("m-0 p-0 list-none flex flex-col gap-3").children(
          steps.map((step, index) =>
            h.li
              .key(String(index))
              .class("flex items-center gap-3 text-[1.05rem] leading-snug")
              .children(h.span.class(stepNumber).children(String(index + 1)), h.span.children(step))
          )
        ),
        h.button
          .class(button("done", "gap-2"), "self-center justify-center min-h-14 px-6 font-display text-[1.2rem]")
          .attrs({ type: "button", popovertarget: HowToPlayId, popovertargetaction: "hide" })
          .children(Icon(h, "check"), text.strings.ui.letsPlay),
        TogetherTip(h, app, text)
      )
    )
}
