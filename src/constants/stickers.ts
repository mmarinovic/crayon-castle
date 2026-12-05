import butterfly from "../../assets/stickers/butterfly.svg"
import candyCane from "../../assets/stickers/candy-cane.svg"
import crown from "../../assets/stickers/crown.svg"
import flower from "../../assets/stickers/flower.svg"
import gift from "../../assets/stickers/gift.svg"
import heart from "../../assets/stickers/heart.svg"
import paw from "../../assets/stickers/paw.svg"
import rainbow from "../../assets/stickers/rainbow.svg"
import snowflake from "../../assets/stickers/snowflake.svg"
import star from "../../assets/stickers/star.svg"
import sun from "../../assets/stickers/sun.svg"
import tree from "../../assets/stickers/tree.svg"
import { StickerId } from "../domain/ids.ts"

export interface Sticker {
  readonly id: StickerId
  readonly url: string
}

export const Stickers: ReadonlyArray<Sticker> = [
  { id: StickerId.make("star"), url: star },
  { id: StickerId.make("heart"), url: heart },
  { id: StickerId.make("flower"), url: flower },
  { id: StickerId.make("rainbow"), url: rainbow },
  { id: StickerId.make("sun"), url: sun },
  { id: StickerId.make("crown"), url: crown },
  { id: StickerId.make("butterfly"), url: butterfly },
  { id: StickerId.make("snowflake"), url: snowflake },
  { id: StickerId.make("candy-cane"), url: candyCane },
  { id: StickerId.make("gift"), url: gift },
  { id: StickerId.make("tree"), url: tree },
  { id: StickerId.make("paw"), url: paw }
]
