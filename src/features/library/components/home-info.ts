import type { Html } from "@effect/ui/html"
import { Button, Dialog } from "@effect/ui-kit"
import { LanguagesGuideUrl, PicturesGuideUrl, RepositoryUrl } from "../../../constants/brand.ts"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { button, ui } from "../../../styles/ui.ts"
import { LibraryMessage } from "../library-message.ts"
import type { Text } from "../../../i18n/text.ts"

const homeText = "m-0 max-w-[68ch] text-muted font-semibold leading-normal"

export const HomeIntro = (h: Html.H<LibraryMessage>, text: Text) =>
  h.div
    .class("flex flex-col gap-1.5 pt-1 px-0.5 pb-1.5")
    .children(
      h.h1
        .class("m-0 font-display text-[clamp(1.6rem,4vw,2.3rem)] leading-[1.1] text-balance")
        .children(text.strings.ui.homeTitle),
      h.p.class(homeText).children(text.strings.ui.homeIntro)
    )

export const HomeFooter = (h: Html.H<LibraryMessage>, hasSaved: boolean, text: Text) =>
  h.footer
    .class("flex flex-col gap-2 mt-10 mb-6 p-[22px] border-3 border-ink rounded-4xl bg-card")
    .children(
      h.h2.class("m-0 font-display text-[1.35rem]").children(text.strings.ui.aboutTitle),
      h.p.class(homeText).children(text.strings.ui.aboutBody),
      h.div
        .class("flex flex-wrap gap-3 mt-2")
        .children(
          h.a
            .class(button("plain", "gap-2"))
            .attrs({ href: RepositoryUrl, target: "_blank", rel: "noopener" })
            .children(Icon(h, "github"), text.strings.ui.sourceCode),
          hasSaved &&
            Button(h, { onPress: LibraryMessage.ClickedClearAll() })
              .class(button("warn", "gap-2"))
              .children(Icon(h, "trash"), text.strings.ui.clearAll)
        )
    )

export const ClearAllDialog = (h: Html.H<LibraryMessage>, open: boolean, text: Text) =>
  Dialog(h, {
    key: "clear-all",
    props: { open },
    onEmit: {
      RequestedOpen: () => LibraryMessage.ClickedClearAll(),
      RequestedClose: () => LibraryMessage.RequestedCloseClearAll(),
      Settled: () => undefined
    },
    view: (dialog) =>
      h.div
        .class(ui.dialogHost)
        .children(
          dialog
            .portal(h.dialog)
            ?.children(
              dialog.backdrop(h.div.class(ui.dialogBackdrop)),
              dialog
                .viewport(h.div.class(ui.dialogViewport))
                .children(
                  dialog
                    .popup(h.div.class(ui.dialog))
                    .children(
                      dialog.title(h.h2.class(ui.dialogTitle)).children(text.strings.ui.clearAllTitle),
                      dialog.description(h.p.class(ui.dialogText)).children(text.strings.ui.clearAllBody),
                      h.div
                        .class(ui.dialogActions)
                        .children(
                          Button(h, { onPress: LibraryMessage.ClickedConfirmClearAll() })
                            .class(button("warn"))
                            .children(text.strings.ui.clearAllConfirm),
                          dialog.close(h.button.class(button())).children(text.strings.ui.cancel)
                        )
                    )
                )
            )
        )
  })

const ContributeCard = (
  h: Html.H<LibraryMessage>,
  options: {
    readonly href: string
    readonly icon: IconName
    readonly tone: string
    readonly title: string
    readonly body: string
  }
) =>
  h.a
    .class(
      `flex items-start gap-3.5 p-4 ${ui.panel} no-underline text-ink transition-transform duration-150 hover:-rotate-[1deg] hover:-translate-y-0.5 active:rotate-0 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none`
    )
    .attrs({ href: options.href, target: "_blank", rel: "noopener" })
    .children(
      h.span
        .class("grid place-items-center flex-none size-14 border-3 border-ink rounded-2xl", options.tone)
        .children(Icon(h, options.icon, "size-8")),
      h.span
        .class("flex flex-col gap-1")
        .children(
          h.span.class("font-display text-[1.25rem] leading-tight").children(options.title),
          h.span.class("text-muted leading-snug").children(options.body)
        )
    )

export const ContributeSection = (h: Html.H<LibraryMessage>, text: Text) =>
  h.section.class("flex flex-col gap-3 mt-10").children(
    h.h2.class("m-0 font-display text-[1.6rem]").children(text.strings.ui.contributeTitle),
    h.p.class(homeText).children(text.strings.ui.contributeIntro),
    h.div.class("grid grid-cols-2 narrow:grid-cols-1 gap-[18px]").children(
      ContributeCard(h, {
        href: PicturesGuideUrl,
        icon: "plus",
        tone: "bg-sun",
        title: text.strings.ui.contributePack,
        body: text.strings.ui.contributePackBody
      }),
      ContributeCard(h, {
        href: LanguagesGuideUrl,
        icon: "translate",
        tone: "bg-sky text-white",
        title: text.strings.ui.contributeLanguage,
        body: text.strings.ui.contributeLanguageBody
      })
    )
  )
