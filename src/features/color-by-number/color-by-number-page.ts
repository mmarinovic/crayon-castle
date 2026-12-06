import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { ColorByNumberPictures } from "../../constants/color-by-number.ts"
import { findPicture } from "../../catalog/pictures.ts"
import { GalleryTag } from "../../domain/gallery.ts"
import type { Picture } from "../../domain/picture.ts"
import { Preferences } from "../../domain/preferences.ts"
import { areasLeft, isSolved, nextUnfinished } from "../../engine/color-by-number.ts"
import { pictureName } from "../../i18n/content.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { PictureAreas } from "../../services/picture-areas.ts"
import { button, ui } from "../../styles/ui.ts"
import { ColorByNumberMessage, WrongTap } from "./color-by-number-message.ts"
import { NumberCanvas } from "./components/number-canvas.ts"
import { PlayHeader } from "../../components/game-kit/play-header.ts"
import { CelebrateBoard } from "../../commands/celebrate.ts"
import { PictureId } from "../../domain/ids.ts"
import { freshGalleryItemId } from "../../platform/random.ts"
import { White } from "../../constants/basic-colors.ts"

class SaveToGallery extends Command.Service<SaveToGallery>()("color-by-number/SaveToGallery", {
  args: { pictureId: PictureId, name: Schema.String, image: Schema.String },
  success: ColorByNumberMessage,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return ({ pictureId, name, image }) =>
        gallery.add({ id: freshGalleryItemId(), pictureId, name, savedAt: Date.now(), image }).pipe(
          Effect.match({
            onSuccess: (added) => ColorByNumberMessage.SucceededSaveToGallery({ droppedOldest: added.droppedOldest }),
            onFailure: () => ColorByNumberMessage.FailedSaveToGallery()
          })
        )
    })
  )
}

const Choices: ReadonlyArray<Picture> = ColorByNumberPictures.flatMap((id) => {
  const picture = findPicture(id)
  return picture === undefined ? [] : [picture]
})

const nameOf = (pictureId: PictureId | null, text: Text): string => {
  const picture = pictureId === null ? undefined : findPicture(pictureId)
  return picture === undefined ? "" : pictureName(picture, text.language)
}

const page =
  "fixed inset-x-0 top-0 bottom-(--bar-space) mx-auto max-w-[calc(100dvh-var(--bar-space)+190px)] tall:max-w-none flex flex-col gap-3 bg-bg pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) compact:gap-2"

const crayonSwatch =
  "relative grid place-items-center size-16 compact:size-14 flex-none rounded-full border-3 border-ink shadow-hard-3 transition-[scale,box-shadow,opacity] duration-150 active:scale-95 motion-reduce:transition-none"

const ColorByNumberModel = Schema.Struct({
  pictureId: Schema.NullOr(PictureId),
  status: Schema.Literals(["loading", "ready", "failed"]),
  palette: Schema.Array(Schema.String),
  numbers: Schema.Array(Schema.NullOr(Schema.Number)),
  picked: Schema.NullOr(Schema.Number),
  filled: Schema.Array(Schema.Number),
  wrong: Schema.NullOr(WrongTap),
  missed: Schema.Boolean,
  solved: Schema.Boolean,
  notice: Schema.NullOr(Schema.String)
})

const ColorByNumberDef = Html.component({
  name: "ColorByNumberPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorByNumberModel,
  message: ColorByNumberMessage
})

type Model = typeof ColorByNumberModel.Type

const fresh = (pictureId: PictureId | null): Model => ({
  pictureId,
  status: "loading",
  palette: [],
  numbers: [],
  picked: null,
  filled: [],
  wrong: null,
  missed: false,
  solved: false,
  notice: null
})

const PicturePicker = (h: Html.H<ColorByNumberMessage>, text: Text) =>
  h.div.class(ui.grid, "grid-cols-[repeat(auto-fill,minmax(180px,1fr))]").children(
    Choices.map((picture) =>
      h.button
        .key(picture.id)
        .class(ui.card, "bg-card cursor-pointer")
        .attrs({
          type: "button",
          "aria-label": fill(text.strings.ui.colorPicture, { name: pictureName(picture, text.language) })
        })
        .on("click", ColorByNumberMessage.PickedPicture({ pictureId: picture.id }))
        .children(
          h.span
            .class(ui.thumb)
            .children(
              h.img
                .class(ui.thumbLayer, "object-contain")
                .attrs({ src: picture.art, alt: "", loading: "lazy", draggable: "false" })
            ),
          h.span.class(ui.cardName).children(pictureName(picture, text.language))
        )
    )
  )

const Crayon = (h: Html.H<ColorByNumberMessage>, model: Model, number: number, text: Text) => {
  const done = areasLeft(model.numbers, model.filled, number) === 0
  const picked = model.picked === number
  return h.button
    .key(`crayon-${number}`)
    .class(crayonSwatch, picked ? "scale-112 shadow-picked z-1" : "", done && !picked && "opacity-55")
    .style({ background: model.palette[number] ?? White })
    .attrs({
      type: "button",
      "aria-pressed": String(picked),
      "aria-label": fill(
        done ? text.strings.games["color-by-number"].crayonDone : text.strings.games["color-by-number"].crayon,
        {
          number: number + 1
        }
      )
    })
    .on("click", ColorByNumberMessage.PickedCrayon({ number }))
    .children(
      h.span
        .class(
          "grid place-items-center size-9 compact:size-8 rounded-full border-2 border-ink bg-white font-display text-[1.35rem] leading-none"
        )
        .children(done ? Icon(h, "check", "size-5") : String(number + 1))
    )
}

const Tray = (h: Html.H<ColorByNumberMessage>, model: Model, text: Text) =>
  h.div
    .class(
      `flex-none grid grid-cols-2 content-center justify-items-center gap-3.5 p-3.5 ${ui.panel} tall:flex tall:flex-wrap tall:justify-center tall:w-full tall:p-2.5 tall:gap-2.5`
    )
    .attr("aria-label", text.strings.ui.crayons)
    .children(model.palette.map((_, number) => Crayon(h, model, number, text)))

const Finished = (h: Html.H<ColorByNumberMessage>, model: Model, text: Text) =>
  h.div
    .class(
      "flex-none flex flex-col items-center justify-center gap-3 p-4 border-3 border-ink rounded-4xl bg-sun shadow-hard-5 text-center w-full tall:flex-row tall:flex-wrap tall:gap-2.5 tall:p-3"
    )
    .attr("role", "status")
    .children(
      h.p
        .class("m-0 font-display text-[1.9rem] leading-tight tall:basis-full tall:text-[1.5rem]")
        .children(text.strings.games["color-by-number"].solved),
      model.notice !== null && h.p.class("m-0 text-ink/80 tall:basis-full tall:text-[0.95rem]").children(model.notice),
      h.button
        .class(button("primary", "gap-2"), "min-h-14 text-[1.1rem] justify-center compact:px-3 compact:text-base")
        .attr("type", "button")
        .on("click", ColorByNumberMessage.ClickedNextPicture())
        .children(Icon(h, "sparkle"), text.strings.games["color-by-number"].nextPicture),
      h.button
        .class(button("plain", "gap-2"), "min-h-14 text-[1.1rem] justify-center compact:px-3 compact:text-base")
        .attr("type", "button")
        .on("click", ColorByNumberMessage.ClickedMorePictures())
        .children(Icon(h, "grid"), text.strings.ui.morePictures)
    )

const statusLine = (model: Model, text: Text): string => {
  const strings = text.strings.games["color-by-number"]
  if (model.status === "failed") {
    return text.strings.ui.loadFailed
  }
  if (model.status === "loading") {
    return strings.loading
  }
  if (model.missed && model.picked !== null) {
    return fill(strings.tryOther, { number: model.picked + 1 })
  }
  return ""
}

const Playing = (h: Html.H<ColorByNumberMessage>, model: Model, pictureId: PictureId, text: Text) =>
  h.div.class("flex-1 min-h-0 flex gap-5 tall:flex-col tall:justify-center tall:gap-3").children(
    h.div
      .class(
        "relative flex-1 min-h-0 min-w-0 grid place-items-center @container-size tall:flex-initial tall:w-full tall:aspect-square"
      )
      .children(
        NumberCanvas(h, {
          pictureId,
          filled: model.filled,
          picked: model.picked,
          wrong: model.wrong,
          label: nameOf(pictureId, text)
        })
      ),
    h.div.class("flex-none flex flex-col items-center justify-center gap-3 w-[220px] tall:w-auto tall:gap-2").children(
      h.p
        .class(
          "m-0 px-4 py-1.5 border-3 border-ink rounded-3xl bg-card font-display text-[1.05rem] leading-tight text-center shadow-hard-3",
          statusLine(model, text) === "" && "invisible tall:hidden"
        )
        .attrs({ role: "status", "aria-live": "polite" })
        .children(statusLine(model, text) === "" ? " " : statusLine(model, text)),
      model.solved ? Finished(h, model, text) : model.palette.length > 0 && Tray(h, model, text)
    )
  )

export const ColorByNumberPageNoDeps = ColorByNumberDef.make({
  init: () => fresh(null),
  update: {
    PickedPicture: ($, { pictureId }) => $.set(fresh(pictureId)),
    ClickedMorePictures: ($) => $.set(fresh(null)),
    ClickedNextPicture: ($) => {
      const index = Choices.findIndex((picture) => picture.id === $.model.pictureId)
      return $.set(fresh(Choices[(index + 1) % Choices.length]?.id ?? null))
    },
    PickedCrayon: ($, { number }) =>
      $.evolve({ picked: number, missed: false }).run(...cueIf($.props.preferences.sound, "blip")),
    CompletedLoadAreas: ($, { palette, numbers }) =>
      $.evolve({
        status: "ready",
        palette,
        numbers,
        picked: nextUnfinished(numbers, $.model.filled, palette.length, 0)
      }),
    FailedLoadAreas: ($) => $.evolve({ status: "failed" }),
    TappedArea: ($, { area }) => {
      const model = $.model
      const number = model.numbers[area]
      if (model.status !== "ready" || model.solved || number === null || number === undefined) {
        return model
      }
      if (model.filled.includes(area)) {
        return model
      }
      if (number !== model.picked) {
        return $.evolve({ wrong: { area, tries: (model.wrong?.tries ?? 0) + 1 }, missed: true }).run(
          ...cueIf($.props.preferences.sound, "blip")
        )
      }
      const filled = [...model.filled, area]
      if (isSolved(model.numbers, filled)) {
        return $.evolve({ filled, solved: true, missed: false })
          .run(CelebrateBoard.make({}))
          .run(...cueIf($.props.preferences.sound, "fanfare"))
      }
      const picked =
        areasLeft(model.numbers, filled, number) > 0
          ? number
          : nextUnfinished(model.numbers, filled, model.palette.length, number + 1)
      return $.evolve({ filled, picked, missed: false }).run(...cueIf($.props.preferences.sound, "pop"))
    },
    CompletedComposePicture: ($, { image }) =>
      $.model.pictureId === null
        ? $.model
        : $.run(
            SaveToGallery.make({
              pictureId: $.model.pictureId,
              name: nameOf($.model.pictureId, textFor($.props.preferences.language)),
              image
            })
          ),
    SucceededSaveToGallery: ($, { droppedOldest }) => {
      const strings = textFor($.props.preferences.language).strings.ui
      return $.evolve({ notice: droppedOldest ? strings.galleryFull : strings.finishedBody })
    },
    FailedSaveToGallery: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const header = GameHeader(h, {
      text,
      title: text.strings.apps["color-by-number"].name,
      speak: { text: text.strings.games["color-by-number"].intro, preferences: h.props.preferences }
    })
    if (model.pictureId === null) {
      return h.main
        .class(
          "flex flex-col gap-5 min-h-dvh max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+14px)] pb-16 pl-(--gutter-left) pr-(--gutter-right)"
        )
        .children(
          header,
          h.div
            .class("flex flex-col gap-1")
            .children(
              h.h2.class("m-0 font-display text-[1.6rem]").children(text.strings.games["color-by-number"].pickTitle),
              h.p.class("m-0 text-muted text-[1.05rem]").children(text.strings.games["color-by-number"].intro)
            ),
          PicturePicker(h, text)
        )
    }
    return h.section
      .attr("data-playing", "")
      .class(page)
      .children(
        PlayHeader(h, {
          text,
          title: text.strings.apps["color-by-number"].name,
          action: {
            message: ColorByNumberMessage.ClickedMorePictures(),
            icon: "grid",
            label: text.strings.ui.morePictures
          }
        }),
        Playing(h, model, model.pictureId, text)
      )
  }
})

export const ColorByNumberPage = ColorByNumberPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(SaveToGallery.layer, PlayCue.layer, PictureAreas.layer))
)
