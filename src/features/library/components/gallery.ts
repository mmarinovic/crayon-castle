import type { Html } from "@effect/ui/html"
import { Button, Dialog } from "@effect/ui-kit"
import type { GalleryItem } from "../../../domain/gallery.ts"
import { Icon } from "../../../components/icon.ts"
import { button, ui } from "../../../styles/ui.ts"
import { LibraryMessage } from "../library-message.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"

const savedOn = (savedAt: number, text: Text) =>
  new Date(savedAt).toLocaleDateString(text.language, { month: "short", day: "numeric" })

export const GalleryGrid = (h: Html.H<LibraryMessage>, items: ReadonlyArray<GalleryItem>, text: Text) =>
  items.length === 0
    ? h.p.class(ui.empty).children(text.strings.ui.emptyGallery)
    : h.div.class(ui.grid).children(
        items.map((item) =>
          h.button
            .key(item.id)
            .class(ui.card, "bg-card")
            .attr("type", "button")
            .attr("aria-label", fill(text.strings.ui.openPicture, { name: item.name }))
            .on("click", LibraryMessage.ClickedGalleryItem({ id: item.id }))
            .children(
              h.div.class(ui.thumb).children(h.img.class(ui.thumbLayer).attrs({ src: item.image, alt: "" })),
              h.span.class(ui.cardName).children(item.name),
              h.span.class(ui.cardDate).children(savedOn(item.savedAt, text))
            )
        )
      )

export interface GalleryViewerOptions {
  readonly item: GalleryItem | undefined
  readonly canSave: boolean
  readonly canPrint: boolean
  readonly confirmingDelete: boolean
  readonly notice: string | null
}

export const GalleryViewer = (h: Html.H<LibraryMessage>, options: GalleryViewerOptions, text: Text) =>
  Dialog(h, {
    key: "gallery-viewer",
    props: { open: options.item !== undefined },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: () => LibraryMessage.RequestedCloseViewer(),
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
                      dialog.title(h.h2.class(ui.dialogTitle)).children(options.item?.name ?? ""),
                      options.item &&
                        h.img.class(ui.dialogImage).attrs({ src: options.item.image, alt: options.item.name }),
                      options.notice !== null && dialog.description(h.p.class(ui.dialogText)).children(options.notice),
                      h.div
                        .class(ui.dialogActions)
                        .children(
                          options.canSave &&
                            Button(h, { onPress: LibraryMessage.ClickedSaveGalleryItem() })
                              .class(button("primary"))
                              .children(Icon(h, "download"), h.span(text.strings.ui.savePicture)),
                          options.canPrint &&
                            Button(h, { onPress: LibraryMessage.ClickedPrintGalleryItem() })
                              .class(button())
                              .children(Icon(h, "printer"), h.span(text.strings.ui.printPicture)),
                          options.confirmingDelete
                            ? Button(h, { onPress: LibraryMessage.ClickedConfirmDeleteGalleryItem() })
                                .class(button("warn"))
                                .children(`${text.strings.ui.delete}?`)
                            : Button(h, { onPress: LibraryMessage.ClickedDeleteGalleryItem() })
                                .class(button())
                                .children(Icon(h, "trash"), h.span(text.strings.ui.delete)),
                          dialog.close(h.button.class(button())).children(text.strings.ui.close)
                        )
                    )
                )
            )
        )
  })
