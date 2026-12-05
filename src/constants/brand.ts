export const Ink = "#2A2350"

export const BrandPink = "#FF5C8A"

export const BrandSky = "#3AA8F0"

export const BrandSun = "#FFC83D"

export const BrandMint = "#3CC8A0"

export const BrandGrape = "#8E5CE6"

export const OutlineInk = { r: 34, g: 28, b: 60 } as const

export const CelebrationColors = [BrandPink, BrandSky, BrandSun, BrandMint, BrandGrape] as const

export const RainbowColors = ["#E53935", "#FB8C00", "#FDD835", "#43A047", "#1E88E5", "#8E24AA"] as const

export const AppName = "Crayon Castle"

export const RepositoryUrl = "https://github.com/mmarinovic/crayon-castle"

export const AuthorLinks: ReadonlyArray<{ readonly id: "x" | "github"; readonly url: string; readonly label: string }> =
  [
    { id: "x", url: "https://x.com/markomarinovic", label: "@markomarinovic" },
    { id: "github", url: RepositoryUrl, label: "GitHub" }
  ]

export const PicturesGuideUrl = `${RepositoryUrl}/blob/main/pictures/README.md`

export const LanguagesGuideUrl = `${RepositoryUrl}/blob/main/locales/README.md`

export const SiteUrl = "https://crayoncastle.app"
