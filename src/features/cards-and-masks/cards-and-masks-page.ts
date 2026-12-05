import { Command, Component, Router, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Pictures } from "../../catalog/pictures.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import type { IconName } from "../../components/icon.ts"
import type { Artwork, StartedArtwork } from "../../domain/artwork.ts"
import type { Picture } from "../../domain/picture.ts"
import { Preferences } from "../../domain/preferences.ts"
import { pictureName } from "../../i18n/content.ts"
import { textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { ListStartedArtwork } from "../../queries/list-started-artwork.ts"
import { AppRoute } from "../../routes.ts"
import { button, ui } from "../../styles/ui.ts"
import { PictureId } from "../../domain/ids.ts"

const CraftPack = "cards-and-masks"

const CraftKind = Schema.Literals(["masks", "cards"])
type CraftKind = typeof CraftKind.Type

const kindOf = (picture: Picture): CraftKind => (picture.id.endsWith("-mask") ? "masks" : "cards")

const Crafts = Pictures.filter((picture) => picture.theme === CraftPack)

const CardsAndMasksMessage = UiSchema.TaggedEnum({
  PickedKind: { kind: CraftKind },
  PickedCraft: { id: PictureId },
  ClickedPrintBlank: { id: PictureId }
})
type CardsAndMasksMessage = typeof CardsAndMasksMessage.Type

const OpenCraft = (id: PictureId) => Router.push(AppRoute, AppRoute.Picture({ params: { id } })).pipe(Command.asNoop)

const KindTab = (h: Html.H<CardsAndMasksMessage>, kind: CraftKind, current: CraftKind, icon: IconName, label: string) =>
  h.button
    .class(
      button("plain", "gap-2"),
      "flex-1 justify-center min-h-14 font-display text-[1.2rem] active:scale-95 motion-reduce:active:scale-100",
      kind === current && "bg-sun"
    )
    .attrs({ type: "button", "aria-pressed": String(kind === current) })
    .on("click", CardsAndMasksMessage.PickedKind({ kind }))
    .children(Icon(h, icon, "flex-none size-7"), label)

const Step = (h: Html.H<CardsAndMasksMessage>, number: number, icon: IconName, label: string, tone: string) =>
  h.li
    .class("flex flex-col items-center gap-1.5 min-w-0 text-center")
    .children(
      h.span
        .class("relative grid place-items-center size-16 border-3 border-ink rounded-full shadow-hard-3", tone)
        .children(
          Icon(h, icon, "size-8"),
          h.span
            .class(
              "absolute -top-1.5 -left-1.5 grid place-items-center size-7 rounded-full bg-ink text-white text-[0.9rem]"
            )
            .children(String(number))
        ),
      h.span.class("text-[0.95rem] leading-tight text-balance").children(label)
    )

const HowTo = (h: Html.H<CardsAndMasksMessage>, text: Text) => {
  const strings = text.strings.games["cards-and-masks"]
  return h.section
    .class(
      `grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 p-4 ${ui.tray} narrow:grid-cols-1 narrow:gap-3 narrow:p-3`
    )
    .attr("aria-label", strings.howTitle)
    .children(
      h.div
        .class("flex flex-col items-center gap-2 narrow:flex-row narrow:justify-center")
        .children(
          h.div
            .class(
              "relative grid place-items-center w-28 h-20 border-3 border-dashed border-ink rounded-2xl bg-butter narrow:w-24 narrow:h-14"
            )
            .children(
              Icon(h, "mask", "size-10 narrow:size-8"),
              h.span
                .class(
                  "absolute -top-4 -right-4 grid place-items-center size-10 border-3 border-ink rounded-full bg-pink text-white motion-safe:animate-bounce"
                )
                .children(Icon(h, "scissors", "size-5"))
            ),
          h.span.class("font-display text-[1rem]").children(strings.cutLine)
        ),
      h.div
        .class("flex flex-col gap-2 min-w-0")
        .children(
          h.h2.class("m-0 font-display text-[1.4rem] narrow:text-center").children(strings.howTitle),
          h.ol
            .class("grid grid-cols-3 gap-3 m-0 p-0 list-none")
            .children(
              Step(h, 1, "palette", strings.howColor, "bg-sky text-white"),
              Step(h, 2, "printer", strings.howPrint, "bg-sun"),
              Step(h, 3, "scissors", strings.howCut, "bg-mint")
            ),
          h.p.class("m-0 text-muted text-[0.9rem] narrow:text-center").children(strings.grownUp)
        )
    )
}

const CraftCard = (
  h: Html.H<CardsAndMasksMessage>,
  picture: Picture,
  artwork: Artwork | undefined,
  canPrint: boolean,
  text: Text
) => {
  const strings = text.strings.games["cards-and-masks"]
  const name = pictureName(picture, text.language)
  return h.li
    .key(picture.id)
    .class(`flex flex-col gap-2.5 p-3 ${ui.panel} narrow:p-2 narrow:gap-2 narrow:shadow-hard-3`)
    .children(
      h.button
        .class(
          ui.thumb,
          "block w-full p-0 border-3 border-dashed border-ink cursor-pointer transition-transform duration-150 hover:-rotate-1 active:scale-97 motion-reduce:transition-none"
        )
        .attrs({ type: "button", "aria-label": `${strings.color}: ${name}` })
        .on("click", CardsAndMasksMessage.PickedCraft({ id: picture.id }))
        .children(
          artwork?.paint && h.img.class(ui.thumbLayer).attrs({ src: artwork.paint, alt: "" }),
          h.img
            .class(ui.thumbLayer, "mix-blend-multiply")
            .attrs({ src: picture.art, alt: "", loading: "lazy", decoding: "async" }),
          artwork?.ink && h.img.class(ui.thumbLayer).attrs({ src: artwork.ink, alt: "" }),
          artwork?.stickers && h.img.class(ui.thumbLayer).attrs({ src: artwork.stickers, alt: "" })
        ),
      h.span.class(ui.cardName, "text-center").children(name),
      h.div.class("flex gap-2").children(
        h.button
          .class(
            button("primary", "gap-1.5"),
            "flex-1 justify-center min-h-12 whitespace-nowrap font-display text-[1.05rem]"
          )
          .attr("type", "button")
          .on("click", CardsAndMasksMessage.PickedCraft({ id: picture.id }))
          .children(Icon(h, "brush", `${ui.icon} narrow:hidden`), strings.color),
        canPrint &&
          h.button
            .class(button("plain"), "justify-center size-12 p-0")
            .attrs({ type: "button", "aria-label": `${strings.print}: ${name}`, title: strings.print })
            .on("click", CardsAndMasksMessage.ClickedPrintBlank({ id: picture.id }))
            .children(Icon(h, "printer"))
      )
    )
}

const CardsAndMasksDef = Html.component({
  name: "CardsAndMasksPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({ kind: CraftKind }),
  message: CardsAndMasksMessage,
  queries: {
    started: { query: ListStartedArtwork, args: () => ({}) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  }
})

export const CardsAndMasksPageNoDeps = CardsAndMasksDef.make({
  init: () => ({ kind: "masks" }),
  update: {
    PickedKind: ($, { kind }) => {
      const step = $.evolve({ kind })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedCraft: ($, { id }) => {
      const step = $.run(OpenCraft(id))
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedPrintBlank: ($, { id }) => {
      const picture = Crafts.find((craft) => craft.id === id)
      return picture === undefined ? $.model : $.run(PrintImage.make({ image: picture.art }))
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games["cards-and-masks"]
    const started = AsyncResult.getOrElse(h.queries.started, (): StartedArtwork => ({}))
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    const shown = Crafts.filter((picture) => kindOf(picture) === model.kind)
    return h.main
      .class(
        "flex flex-col gap-4 min-h-dvh max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pl-(--gutter-left) pr-(--gutter-right) narrow:gap-3"
      )
      .children(
        GameHeader(h, {
          text,
          title: text.strings.apps["cards-and-masks"].name,
          speak: { text: text.strings.games["cards-and-masks"].intro, preferences: h.props.preferences }
        }),
        HowTo(h, text),
        h.div
          .class("flex gap-3")
          .children(
            KindTab(h, "masks", model.kind, "mask", strings.masks),
            KindTab(h, "cards", model.kind, "cards", strings.cards)
          ),
        h.ul
          .key(model.kind)
          .class(
            "grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5 m-0 p-0 list-none narrow:grid-cols-2 narrow:gap-3 motion-safe:animate-swirl"
          )
          .children(shown.map((picture) => CraftCard(h, picture, started[picture.id], features.canPrint, text)))
      )
  }
})

export const CardsAndMasksPage = CardsAndMasksPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, PrintImage.layer, GetHostFeatures.layer, ListStartedArtwork.layer))
)
