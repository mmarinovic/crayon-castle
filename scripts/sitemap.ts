import { writeFile } from "node:fs/promises"
import { CastleApps, Rooms } from "../src/catalog/castle.ts"
import { SiteUrl } from "../src/constants/brand.ts"
import { PictureId } from "../src/domain/ids.ts"
import { BuiltInPictures, CategoryIds } from "../src/generated/catalog.ts"
import { AppRoute } from "../src/routes.ts"

const routes: ReadonlyArray<AppRoute> = [
  AppRoute.Home(),
  ...Rooms.map((room) => AppRoute.Room({ params: { room: room.id } })),
  ...CastleApps.map((app) => app.route),
  ...CategoryIds.map((pack) => AppRoute.Pack({ params: { pack } })),
  ...BuiltInPictures.map((picture) => AppRoute.Picture({ params: { id: PictureId.make(picture.id) } }))
]

const locations = [...new Set(routes.map((route) => `${SiteUrl}${AppRoute.print(route)}`))]

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...locations.map((location) => `  <url><loc>${location}</loc></url>`),
  "</urlset>",
  ""
].join("\n")

await writeFile(new URL("../dist/sitemap.xml", import.meta.url), sitemap)
console.log(`dist/sitemap.xml  lists ${locations.length} pages`)
