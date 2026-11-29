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

export interface Sticker {
  readonly id: string
  readonly url: string
}

export const Stickers: ReadonlyArray<Sticker> = [
  { id: "star", url: star },
  { id: "heart", url: heart },
  { id: "flower", url: flower },
  { id: "rainbow", url: rainbow },
  { id: "sun", url: sun },
  { id: "crown", url: crown },
  { id: "butterfly", url: butterfly },
  { id: "snowflake", url: snowflake },
  { id: "candy-cane", url: candyCane },
  { id: "gift", url: gift },
  { id: "tree", url: tree },
  { id: "paw", url: paw }
]
