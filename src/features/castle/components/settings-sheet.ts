import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { RepositoryUrl } from "../../../constants/brand.ts"
import { Languages } from "../../../generated/locales.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { AppConfig } from "../../../config.ts"
import { button } from "../../../styles/ui.ts"
import { NavMessage } from "../castle-nav-message.ts"
import { Sheet } from "./sheet.ts"

export interface SettingsSheetOptions {
  readonly open: boolean
  readonly voice: boolean
  readonly sound: boolean
  readonly canInstall: boolean
  readonly confirmingClear: boolean
  readonly grownUp: boolean
  readonly check: GrownUpSum
}

export interface GrownUpSum {
  readonly a: number
  readonly b: number
  readonly answer: number
  readonly choices: ReadonlyArray<number>
}

const Check = AppConfig.grownUpCheck

export const grownUpSum = (asks: number): GrownUpSum => {
  const [a, b] = Check.sums[asks % Check.sums.length] ?? [7, 5]
  const answer = a + b
  const shift = asks % Check.offsets.length
  const offsets = [...Check.offsets.slice(shift), ...Check.offsets.slice(0, shift)]
  return { a, b, answer, choices: offsets.map((offset) => answer + offset) }
}

const GrownUpGate = (h: Html.H<NavMessage>, check: GrownUpSum, text: Text) =>
  h.section.class(group, "items-center text-center").children(
    h.span
      .class("grid place-items-center size-14 border-3 border-ink rounded-full bg-sun")
      .children(Icon(h, "shield", "size-8")),
    h.h3.class(heading).children(text.strings.ui.grownUpTitle),
    h.p.class("m-0 text-muted").children(text.strings.ui.grownUpHint),
    h.p
      .class("m-0 font-display text-[1.6rem]")
      .children(fill(text.strings.ui.grownUpQuestion, { a: check.a, b: check.b })),
    h.div.class("flex flex-wrap justify-center gap-3").children(
      check.choices.map((choice) =>
        h.button
          .key(String(choice))
          .class(button("plain"), "justify-center min-w-20 min-h-14 font-display text-[1.4rem]")
          .attr("type", "button")
          .on("click", NavMessage.PickedGrownUpAnswer({ answer: choice }))
          .children(String(choice))
      )
    )
  )

const group = "flex flex-col gap-2.5 p-4 border-3 border-ink rounded-4xl bg-card"
const heading = "m-0 font-display text-[1.2rem]"

const Switch = (
  h: Html.H<NavMessage>,
  options: { on: boolean; icon: IconName; label: string; body: string; message: NavMessage }
) =>
  h.section.class(group).children(
    h.button
      .class(button("plain", "gap-3"), "self-start", options.on && "bg-sun")
      .attrs({ type: "button", role: "switch", "aria-checked": String(options.on) })
      .on("click", options.message)
      .children(
        Icon(h, options.icon),
        h.span.class("font-display text-[1.1rem]").children(options.label),
        h.span
          .class("relative flex-none w-11 h-6 rounded-full border-3 border-ink", options.on ? "bg-mint" : "bg-snow")
          .children(
            h.span.class(
              "absolute top-0.5 size-3.5 rounded-full bg-ink transition-[left] duration-150 motion-reduce:transition-none",
              options.on ? "left-5.5" : "left-0.5"
            )
          )
      ),
    h.p.class("m-0 text-muted leading-normal").children(options.body)
  )

export const SettingsSheet = (h: Html.H<NavMessage>, options: SettingsSheetOptions, text: Text) =>
  Sheet(
    h,
    {
      key: "sheet-settings",
      open: options.open,
      title: text.strings.ui.settings,
      onOpen: NavMessage.OpenedSheet({ sheet: "settings" }),
      onClose: NavMessage.ClosedSheet()
    },
    text,
    options.grownUp
      ? [
          h.section.class(group).children(
            h.h3.class(heading).children(text.strings.ui.language),
            h.div.class("flex flex-wrap gap-2").children(
              Languages.map((language) =>
                h.button
                  .key(language.code)
                  .class(button("plain", "gap-2"))
                  .attrs({
                    type: "button",
                    lang: language.code,
                    "aria-pressed": String(language.code === text.language)
                  })
                  .class(language.code === text.language && "bg-sun")
                  .on("click", NavMessage.PickedLanguage({ language: language.code }))
                  .children(Icon(h, "globe"), text.strings.ui.languageNames[language.code])
              )
            )
          ),
          Switch(h, {
            on: options.voice,
            icon: options.voice ? "speak" : "soundOff",
            label: text.strings.ui.voiceLabel,
            body: text.strings.ui.voiceBody,
            message: NavMessage.ToggledVoice({ voice: !options.voice })
          }),
          Switch(h, {
            on: options.sound,
            icon: options.sound ? "soundOn" : "soundOff",
            label: text.strings.ui.soundsLabel,
            body: text.strings.ui.soundsBody,
            message: NavMessage.ToggledSound({ sound: !options.sound })
          }),
          options.canInstall &&
            h.section
              .class(group)
              .children(
                h.button
                  .class(button("primary", "gap-2"), "self-start")
                  .attr("type", "button")
                  .on("click", NavMessage.ClickedInstall())
                  .children(Icon(h, "download"), text.strings.ui.installApp)
              ),
          h.section
            .class(group)
            .children(
              h.h3.class(heading).children(text.strings.ui.aboutTitle),
              h.p.class("m-0 text-muted leading-normal").children(text.strings.ui.aboutBody),
              h.a
                .class(button("plain", "gap-2"), "self-start")
                .attrs({ href: RepositoryUrl, target: "_blank", rel: "noopener" })
                .children(Icon(h, "github"), text.strings.ui.sourceCode)
            ),
          h.section
            .class(group)
            .children(
              options.confirmingClear
                ? [
                    h.h3.class(heading).children(text.strings.ui.clearAllTitle),
                    h.p.class("m-0 text-muted leading-normal").children(text.strings.ui.clearAllBody),
                    h.button
                      .class(button("warn", "gap-2"), "self-start")
                      .attr("type", "button")
                      .on("click", NavMessage.ClickedConfirmClearAll())
                      .children(Icon(h, "trash"), text.strings.ui.clearAllConfirm)
                  ]
                : h.button
                    .class(button("plain", "gap-2"), "self-start")
                    .attr("type", "button")
                    .on("click", NavMessage.ClickedClearAll())
                    .children(Icon(h, "trash"), text.strings.ui.clearAll)
            )
        ]
      : [GrownUpGate(h, options.check, text)]
  )
