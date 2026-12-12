import type { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { Pictures, findPicture } from "../../catalog/pictures.ts"
import { SeasonalThemes } from "../../catalog/packs.ts"
import type { Picture } from "../../domain/picture.ts"
import { Icon } from "../icon.ts"
import type { GalleryItem } from "../../domain/gallery.ts"
import type { LanguageCode } from "../../i18n/text.ts"
import { pictureName } from "../../i18n/content.ts"
import { button, ui } from "../../styles/ui.ts"
import { seededRandom, shuffle } from "../../engine/random.ts"
import { PictureId } from "../../domain/ids.ts"

export const PictureChoice = Schema.Struct({
  key: Schema.String,
  image: Schema.String,
  thumb: Schema.String,
  pictureId: PictureId,
  name: Schema.String
})
export type PictureChoice = typeof PictureChoice.Type

const skipped: ReadonlyArray<string> = AppConfig.pictureOfTheDay.skipPacks

const withExamples = Pictures.filter((picture) => picture.example !== null && !skipped.includes(picture.theme))
const inSeason = withExamples.filter((picture) => SeasonalThemes.includes(picture.theme))
const offSeason = withExamples.filter((picture) => !SeasonalThemes.includes(picture.theme))

const pickExamples = (seed: number, count: number): ReadonlyArray<Picture> => {
  const random = seededRandom(seed)
  const seasonal = shuffle(inSeason, random).slice(0, Math.round(count * AppConfig.seasonalPickerShare))
  const rest = shuffle(offSeason, random).slice(0, count - seasonal.length)
  return shuffle([...seasonal, ...rest], random)
}

export const exampleChoices = (seed: number, count: number, language: LanguageCode): ReadonlyArray<PictureChoice> =>
  pickExamples(seed, count).flatMap((picture) =>
    picture.example === null
      ? []
      : [
          {
            key: `example:${picture.id}`,
            image: picture.example,
            thumb: picture.exampleThumb ?? picture.example,
            pictureId: picture.id,
            name: pictureName(picture, language)
          }
        ]
  )

export const galleryChoices = (items: ReadonlyArray<GalleryItem>, builtInOnly: boolean): ReadonlyArray<PictureChoice> =>
  items.flatMap((item) =>
    builtInOnly && findPicture(item.pictureId) === undefined
      ? []
      : [
          {
            key: `gallery:${item.id}`,
            image: item.image,
            thumb: item.image,
            pictureId: item.pictureId,
            name: item.name
          }
        ]
  )

export interface PicturePickerOptions<M> {
  readonly title: string
  readonly yourPictures: string
  readonly morePictures: string
  readonly gallery: ReadonlyArray<PictureChoice>
  readonly examples: ReadonlyArray<PictureChoice>
  readonly onPick: (choice: PictureChoice) => M
  readonly onMore: M
}

const ChoiceGrid = <M>(h: Html.H<M>, choices: ReadonlyArray<PictureChoice>, onPick: (choice: PictureChoice) => M) =>
  h.div.class("grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 narrow:grid-cols-3 narrow:gap-2.5").children(
    choices.map((choice) =>
      h.button
        .key(choice.key)
        .class(ui.card, "bg-card p-2 narrow:p-1.5")
        .attrs({ type: "button", "aria-label": choice.name })
        .on("click", onPick(choice))
        .children(
          h.div
            .class(ui.thumb)
            .children(
              h.img.class(ui.thumbLayer).attrs({ src: choice.thumb, alt: "", loading: "lazy", decoding: "async" })
            )
        )
    )
  )

export const PicturePicker = <M>(h: Html.H<M>, options: PicturePickerOptions<M>) =>
  h.section
    .class("flex flex-col gap-4 self-stretch")
    .children(
      h.h2.class("m-0 font-display text-[1.5rem]").children(options.title),
      options.gallery.length > 0 &&
        h.div
          .class("flex flex-col gap-3")
          .children(
            h.h3
              .class("m-0 flex items-center gap-2 text-muted text-[1.05rem]")
              .children(Icon(h, "gallery"), options.yourPictures),
            ChoiceGrid(h, options.gallery, options.onPick)
          ),
      ChoiceGrid(h, options.examples, options.onPick),
      h.div
        .class("flex justify-center")
        .children(
          h.button
            .class(button("plain", "gap-2"), "min-h-14 text-[1.05rem]")
            .attr("type", "button")
            .on("click", options.onMore)
            .children(Icon(h, "shuffle"), options.morePictures)
        )
    )

export const GridChoiceIcon = <M>(h: Html.H<M>, side: number) =>
  h.svg
    .attrs({ viewBox: "0 0 40 40", "aria-hidden": "true" })
    .class("size-10 flex-none")
    .children(
      Array.from({ length: side * side }, (_, index) => {
        const size = 36 / side
        return h.rect.attrs({
          x: String(2 + (index % side) * size),
          y: String(2 + Math.floor(index / side) * size),
          width: String(size - 1.5),
          height: String(size - 1.5),
          rx: "1.5",
          fill: "currentColor"
        })
      })
    )
