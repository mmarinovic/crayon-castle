import type { Html } from "@effect/ui/html"
import { Button, Dialog } from "@effect/ui-kit"
import type { Text } from "../../../i18n/text.ts"
import { Icon } from "../../../components/icon.ts"
import { button, ui } from "../../../styles/ui.ts"
import { StudioMessage } from "../studio-message.ts"

export const StartOverDialog = (h: Html.H<StudioMessage>, open: boolean, text: Text) =>
  Dialog(h, {
    key: "start-over",
    props: { open },
    onEmit: {
      RequestedOpen: () => StudioMessage.ClickedStartOver(),
      RequestedClose: () => StudioMessage.RequestedCloseStartOver(),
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
                      dialog.title(h.h2.class(ui.dialogTitle)).children(text.strings.ui.startOverTitle),
                      dialog.description(h.p.class(ui.dialogText)).children(text.strings.ui.startOverBody),
                      h.div
                        .class(ui.dialogActions)
                        .children(
                          Button(h, { onPress: StudioMessage.ClickedConfirmStartOver() })
                            .class(button("warn"))
                            .children(text.strings.ui.startOverConfirm),
                          dialog.close(h.button.class(button())).children(text.strings.ui.cancel)
                        )
                    )
                )
            )
        )
  })

export const FinishedDialog = (
  h: Html.H<StudioMessage>,
  options: {
    readonly open: boolean
    readonly image: string | null
    readonly title: string
    readonly notice: string | null
    readonly canSave: boolean
    readonly canPrint: boolean
  },
  text: Text
) =>
  Dialog(h, {
    key: "finished",
    props: { open: options.open },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: () => StudioMessage.RequestedCloseFinished(),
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
                      dialog.title(h.h2.class(ui.dialogTitle)).children(text.strings.ui.finishedTitle),
                      options.image !== null &&
                        h.img.class(ui.dialogImage).attrs({ src: options.image, alt: options.title }),
                      dialog
                        .description(h.p.class(ui.dialogText))
                        .children(options.notice ?? text.strings.ui.finishedBody),
                      h.div
                        .class(ui.dialogActions)
                        .children(
                          options.canSave &&
                            Button(h, { onPress: StudioMessage.ClickedSavePicture() })
                              .class(button("primary"))
                              .children(Icon(h, "download"), h.span(text.strings.ui.savePicture)),
                          options.canPrint &&
                            Button(h, { onPress: StudioMessage.ClickedPrintPicture() })
                              .class(button())
                              .children(Icon(h, "printer"), h.span(text.strings.ui.printPicture)),
                          Button(h, { onPress: StudioMessage.ClickedColorAgain() })
                            .class(button())
                            .children(text.strings.ui.colorAgain),
                          Button(h, { onPress: StudioMessage.ClickedKeepColoring() })
                            .class(button())
                            .children(text.strings.ui.keepColoring),
                          Button(h, { onPress: StudioMessage.ClickedMorePictures() })
                            .class(button())
                            .children(text.strings.ui.morePictures)
                        )
                    )
                )
            )
        )
  })
